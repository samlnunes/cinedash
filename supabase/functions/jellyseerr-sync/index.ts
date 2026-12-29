// Sincroniza status + progresso de downloads consultando o Jellyseerr.
// Aceita dois modos de auth:
//  - User JWT via Authorization header (chamadas do frontend)
//  - Shared secret (JELLYSEERR_WEBHOOK_SECRET) via Authorization header
//    (chamadas do pg_cron rodando server-side)
//
// Se o pedido sumiu do Jellyseerr (GET /request/:id → 404, acontece quando o
// título é removido/re-pedido por lá), cai para GET /movie|tv/:tmdbId e usa o
// mediaInfo do título — e religa o pedido local ao request atual, se houver.

import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const JELLYSEERR_URL = (Deno.env.get('JELLYSEERR_URL') ?? '').replace(/\/+$/, '')
const JELLYSEERR_API_KEY = Deno.env.get('JELLYSEERR_API_KEY')!
const WEBHOOK_SECRET = Deno.env.get('JELLYSEERR_WEBHOOK_SECRET')!
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SUPABASE_ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

interface DownloadItem {
  size?: number
  sizeLeft?: number
  status?: string
  estimatedCompletionTime?: string
}

interface MediaInfo {
  status?: number
  downloadStatus?: DownloadItem[]
  requests?: Array<{ id: number; status?: number; createdAt?: string }>
}

interface LocalRow {
  id: string
  tmdb_id: number
  media_type: string
  status: string
  updated_at: string
}

/**
 * O servidor (cinedash-ops/push_progress.py, a cada 5 min) lê a fila do
 * Radarr/Sonarr direto e grava "downloading" + %. O Jellyseerr muitas vezes não
 * enxerga esses downloads (séries principalmente), então o que ele diz não pode
 * rebaixar o pedido nem zerar o progresso enquanto o servidor estiver atualizando.
 */
const SERVER_FRESH_MS = 20 * 60 * 1000

function deriveStatus(reqStatus: number | undefined, media: MediaInfo | undefined): string | null {
  const mediaStatus = media?.status
  const downloadStatus = media?.downloadStatus
  const hasActiveDownload = Array.isArray(downloadStatus) && downloadStatus.length > 0

  if (reqStatus === 3) return 'rejected'
  if (mediaStatus === 5) return 'done'
  if (hasActiveDownload) return 'downloading'
  // "Parcial" sem download ativo não é "baixando": é série em exibição esperando
  // episódio novo, ou temporada que ainda não achou versão. O servidor
  // (push_progress.py) marca "done" quando a série está em dia e "downloading"
  // quando há algo na fila do Sonarr.
  if (reqStatus === 2) return 'approved'
  if (reqStatus === 1) return 'pending'
  // Sem request (fallback): o título está no Radarr/Sonarr aguardando.
  if (reqStatus === undefined && mediaStatus === 3) return 'approved'
  if (reqStatus === undefined && mediaStatus === 2) return 'pending'
  return null
}

function aggregateProgress(
  items: DownloadItem[] | undefined,
): { pct: number | null; eta: string | null } {
  if (!items || items.length === 0) return { pct: null, eta: null }

  let totalSize = 0
  let totalLeft = 0
  let latestEta: Date | null = null

  for (const it of items) {
    if (typeof it.size === 'number' && it.size > 0) {
      totalSize += it.size
      totalLeft += typeof it.sizeLeft === 'number' ? it.sizeLeft : 0
    }
    if (it.estimatedCompletionTime) {
      const t = new Date(it.estimatedCompletionTime)
      if (!Number.isNaN(t.getTime()) && (!latestEta || t > latestEta)) {
        latestEta = t
      }
    }
  }

  if (totalSize === 0) return { pct: null, eta: latestEta?.toISOString() ?? null }

  const downloaded = totalSize - totalLeft
  const pct = Math.max(0, Math.min(100, Math.round((downloaded / totalSize) * 100)))
  return { pct, eta: latestEta?.toISOString() ?? null }
}

const js = (path: string) =>
  fetch(`${JELLYSEERR_URL}/api/v1${path}`, {
    headers: { 'X-Api-Key': JELLYSEERR_API_KEY, Accept: 'application/json' },
  })

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'Missing auth' }, 401)

    const isCron = authHeader === `Bearer ${WEBHOOK_SECRET}`

    if (!isCron) {
      // Valida como user JWT
      const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        global: { headers: { Authorization: authHeader } },
      })
      const {
        data: { user },
        error: authError,
      } = await userClient.auth.getUser()
      if (authError || !user) return json({ error: 'Invalid auth' }, 401)
    }

    const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY)

    const { data: rows, error: fetchErr } = await admin
      .from('requests')
      .select('id, jellyseerr_request_id, tmdb_id, media_type, status, updated_at')
      .not('jellyseerr_request_id', 'is', null)
      .in('status', ['pending', 'approved', 'downloading'])

    if (fetchErr) return json({ error: fetchErr.message }, 500)

    const byJsId = new Map<number, LocalRow[]>()
    for (const r of rows ?? []) {
      const id = r.jellyseerr_request_id!
      const list = byJsId.get(id) ?? []
      list.push({ id: r.id, tmdb_id: r.tmdb_id, media_type: r.media_type, status: r.status, updated_at: r.updated_at })
      byJsId.set(id, list)
    }

    const result = {
      mode: isCron ? 'cron' : 'user',
      total_checked: byJsId.size,
      updated: 0,
      relinked: [] as Array<{ from: number; to: number | null }>,
      errors: [] as Array<{ jellyseerr_id: number; reason: string }>,
    }

    for (const [jsId, locals] of byJsId.entries()) {
      try {
        let reqStatus: number | undefined
        let media: MediaInfo | undefined
        let newJsId: number | null | undefined // undefined = não mexe

        const resp = await js(`/request/${jsId}`)
        if (resp.ok) {
          const data = await resp.json()
          reqStatus = data?.status
          media = data?.media
        } else if (resp.status === 404) {
          // Pedido sumiu do Jellyseerr: consulta o título pelo TMDB.
          const { tmdb_id, media_type } = locals[0]
          const kind = media_type === 'tv' ? 'tv' : 'movie'
          const info = await js(`/${kind}/${tmdb_id}`)
          if (!info.ok) {
            result.errors.push({
              jellyseerr_id: jsId,
              reason: `request 404; ${kind}/${tmdb_id} returned ${info.status}`,
            })
            continue
          }
          media = (await info.json())?.mediaInfo
          if (!media) {
            result.errors.push({
              jellyseerr_id: jsId,
              reason: `request 404; ${kind}/${tmdb_id} not tracked in Jellyseerr`,
            })
            continue
          }
          const latest = [...(media.requests ?? [])].sort((a, b) => b.id - a.id)[0]
          reqStatus = latest?.status
          newJsId = latest?.id ?? null
          result.relinked.push({ from: jsId, to: newJsId })
        } else {
          result.errors.push({
            jellyseerr_id: jsId,
            reason: `Jellyseerr returned ${resp.status}`,
          })
          continue
        }

        const derived = deriveStatus(reqStatus, media)
        if (!derived) {
          result.errors.push({
            jellyseerr_id: jsId,
            reason: `unmapped status (request=${reqStatus}, media=${media?.status})`,
          })
          continue
        }

        const isActive = derived === 'downloading'
        const { pct, eta } = isActive
          ? aggregateProgress(media?.downloadStatus)
          : { pct: null, eta: null }

        const now = new Date().toISOString()
        const serverFresh = locals.some(
          (l) => l.status === 'downloading' && Date.now() - new Date(l.updated_at).getTime() < SERVER_FRESH_MS,
        )
        // Servidor manda no "baixando": só "disponível"/"recusado" passam por cima.
        const keepServer = serverFresh && derived !== 'done' && derived !== 'rejected'
        // Religa ao request atual (se o título ainda tem um). Se não tiver,
        // mantém o id antigo — o fallback por TMDB continua funcionando.
        const relink = typeof newJsId === 'number' && newJsId !== jsId

        // Enquanto o servidor manda, NÃO escreve na linha: o trigger
        // on_request_updated põe updated_at = now() em qualquer UPDATE, e é o
        // updated_at que diz se o servidor está ativo. Escrever aqui manteria a
        // linha "fresca" para sempre (cron a cada 5 min < janela de 20 min).
        if (keepServer && !relink) continue

        const update: Record<string, unknown> = keepServer
          ? { jellyseerr_request_id: newJsId }
          : {
              status: derived,
              jellyseerr_media_status: media?.status ?? null,
              download_progress_pct: pct,
              download_eta: eta,
              last_synced_at: now,
              updated_at: now,
            }
        if (!keepServer && relink) update.jellyseerr_request_id = newJsId

        const { error: updErr, count } = await admin
          .from('requests')
          .update(update, { count: 'exact' })
          .in('id', locals.map((l) => l.id))

        if (updErr) {
          result.errors.push({ jellyseerr_id: jsId, reason: updErr.message })
          continue
        }
        result.updated += count ?? 0
      } catch (e) {
        result.errors.push({ jellyseerr_id: jsId, reason: String(e) })
      }
    }

    return json(result, 200)
  } catch (e) {
    return json({ error: 'Internal', details: String(e) }, 500)
  }
})

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}
