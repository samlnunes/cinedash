import { t } from '@/shared/i18n'
import type { ReactNode } from 'react'
import { useJellyfinLibrary } from '@/features/jellyfin'
import type { Request, RequestStatus } from '../types/request.types'
import { RequestCard, type Requester } from './request-card'

/** Pedidos agrupados pelo que importa, na ordem de interesse. */
const GROUPS: { title: string; statuses: RequestStatus[] }[] = [
  { title: t('Baixando agora'), statuses: ['downloading'] },
  { title: t('A caminho'), statuses: ['pending', 'approved'] },
  { title: t('Disponíveis no servidor'), statuses: ['done'] },
  { title: t('Recusados'), statuses: ['rejected'] },
]

/**
 * O status salvo no pedido pode ficar para trás (ex.: o filme já entrou no
 * Jellyfin mas o pedido segue "baixando"). Quem manda é o servidor.
 */
export function useLibraryAwareRequests<T extends Request>(requests: T[] | undefined): T[] | undefined {
  const { data: library } = useJellyfinLibrary()
  return requests?.map((r) =>
    r.status !== 'done' &&
    // Série com episódios ainda baixando continua "Baixando" mesmo já tendo parte no servidor.
    !(r.media_type === 'tv' && r.status === 'downloading') &&
    (r.media_type === 'tv' ? library?.tv : library?.movies)?.[String(r.tmdb_id)]
      ? { ...r, status: 'done' as const, download_progress_pct: null, download_eta: null }
      : r,
  )
}

type WithRequester = Request & { profiles?: Requester | null }

interface RequestGroupsProps {
  requests: WithRequester[]
  /** Grupo extra no topo (ex.: "Precisam de atenção" no admin). */
  lead?: { title: string; requests: WithRequester[]; note?: ReactNode }
  /** Mostra quem pediu (admin). */
  showRequester?: boolean
}

/** Grupos lado a lado em telas largas (uma coluna por grupo com itens). */
/** Ordem de avanço: o card juntado mostra o pedido mais adiantado. */
const RANK: Record<RequestStatus, number> = { done: 4, downloading: 3, approved: 2, pending: 1, rejected: 0 }

interface Merged extends WithRequester {
  others: (Requester | null)[]
  ids: string[]
}

/** O mesmo título pedido por várias pessoas vira um item só, com todos que pediram. */
function mergeSameTitle(requests: WithRequester[]): Merged[] {
  const byKey = new Map<string, WithRequester[]>()
  for (const r of requests) {
    const key = `${r.media_type ?? 'movie'}:${r.tmdb_id}`
    byKey.set(key, [...(byKey.get(key) ?? []), r])
  }
  return [...byKey.values()].map((list) => {
    // Quem pediu primeiro vem antes; o status é o do pedido mais adiantado.
    const sorted = [...list].sort((a, b) => a.created_at.localeCompare(b.created_at))
    const lead = list.reduce((best, r) => (RANK[r.status] > RANK[best.status] ? r : best), list[0])
    const first = sorted[0]
    return {
      ...lead,
      created_at: first.created_at,
      profiles: first.profiles,
      others: sorted.slice(1).map((r) => r.profiles ?? null),
      ids: sorted.map((r) => r.id),
    }
  })
}

export function RequestGroups({ requests: rawRequests, lead: rawLead, showRequester = false }: RequestGroupsProps) {
  // Só o admin vê pedidos de várias pessoas; ali o mesmo título aparece uma vez.
  const requests: Merged[] = showRequester
    ? mergeSameTitle(rawRequests)
    : rawRequests.map((r) => ({ ...r, others: [], ids: [r.id] }))
  const leadKeys = new Set(rawLead?.requests.map((r) => `${r.media_type ?? 'movie'}:${r.tmdb_id}`))
  const lead = rawLead && {
    ...rawLead,
    requests: requests.filter((r) => leadKeys.has(`${r.media_type ?? 'movie'}:${r.tmdb_id}`)),
  }
  const leadIds = new Set(lead?.requests.map((r) => r.id))
  const groups = [
    ...(lead && lead.requests.length > 0 ? [{ title: lead.title, items: lead.requests, note: lead.note }] : []),
    ...GROUPS.map((g) => ({
      title: g.title,
      items: requests.filter((r) => g.statuses.includes(r.status) && !leadIds.has(r.id)),
      note: undefined as ReactNode,
    })),
  ].filter((g) => g.items.length > 0)

  const cols =
    groups.length >= 3
      ? 'lg:grid-cols-2 2xl:grid-cols-3'
      : groups.length === 2
        ? 'lg:grid-cols-2'
        : ''

  return (
    <div className={`grid items-start gap-x-12 gap-y-10 ${cols}`}>
      {groups.map((g) => (
        <section key={g.title} className="min-w-0">
          <h2 className="flex items-baseline gap-2 border-b pb-2.5 text-lg font-semibold tracking-tight md:text-xl">
            {g.title}
            <span className="text-base font-normal text-muted-foreground tabular-nums">{g.items.length}</span>
          </h2>
          {g.note && <p className="pt-2 text-sm text-muted-foreground">{g.note}</p>}
          <ul className="divide-y">
            {g.items.map((r) => (
              <RequestCard
                key={r.id}
                request={r}
                requester={showRequester ? (r.profiles ?? null) : undefined}
                coRequesters={r.others}
                groupIds={r.ids}
                cancelMode={showRequester ? 'admin' : 'own'}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
