import { t, uiLocale } from '@/shared/i18n'
import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { posterUrl, tmdbFetch } from '@/shared/api/tmdb/client'
import { useTitleLogo } from '@/features/movie-details'
import type { Request } from '../types/request.types'
import { useCancelRequest } from '../hooks/use-requests'
import { isRequestStuck } from '../lib/request-health'
import { DownloadProgress } from './download-progress'
import { releaseLabel, releaseSentence, useMovieRelease } from '@/features/release-window'
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar'

export interface Requester {
  display_name: string | null
  avatar_url: string | null
}

interface RequestCardProps {
  request: Request
  /** Quem pediu (só no admin). `undefined` = não mostrar. */
  requester?: Requester | null
  /** Mesmo título pedido por mais gente (admin): todos aparecem juntos. */
  coRequesters?: (Requester | null)[]
  /** Ids de todos os pedidos juntados no card (o cancelar do admin leva todos). */
  groupIds?: string[]
  /**
   * own: quem pediu cancela o próprio pedido enquanto não chegou.
   * admin: cancela qualquer pedido, em qualquer etapa (apaga o arquivo).
   */
  cancelMode?: 'own' | 'admin'
}

function shortDate(iso: string) {
  const d = new Date(iso)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d
    .toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
    .replace('.', '')
}

/** Status em texto simples, à direita da linha. */
function statusText(request: Request, stuck: boolean) {
  switch (request.status) {
    case 'pending':
      return { text: t('Aguardando aprovação'), tone: 'text-muted-foreground' }
    case 'approved':
      return stuck
        ? { text: t('Procurando'), tone: 'text-amber-400' }
        : { text: t('Na fila'), tone: 'text-muted-foreground' }
    case 'downloading':
      return { text: t('Baixando'), tone: 'text-foreground' }
    case 'done':
      return { text: t('Disponível'), tone: 'text-emerald-400' }
    case 'rejected':
      return { text: t('Recusado'), tone: 'text-red-400' }
  }
}

/** Arte horizontal do título (TMDB); cai no pôster se não houver. */
function useBackdrop(kind: 'movie' | 'tv', id: number) {
  return useQuery({
    queryKey: [kind, 'backdrop', id],
    queryFn: async () =>
      (await tmdbFetch<{ backdrop_path: string | null }>(`/${kind}/${id}`)).backdrop_path,
    staleTime: 1000 * 60 * 60 * 24,
  })
}

/** Linha de pedido: arte grande com a logo, título, detalhes e o status em texto. */
export function RequestCard({ request, requester, coRequesters = [], groupIds, cancelMode = 'own' }: RequestCardProps) {
  const people = [requester ?? null, ...coRequesters]
  const cancel = useCancelRequest()
  const isTv = request.media_type === 'tv'
  // Filme ainda sem versão digital: não há o que baixar, então não é "travado".
  const waiting = !isTv && (request.status === 'approved' || request.status === 'pending')
  const { data: release } = useMovieRelease(waiting ? request.tmdb_id : null)
  const notOut = waiting && release != null && release.phase !== 'released'
  const stuck = !notOut && isRequestStuck(request)
  const label = request.status === 'approved' && notOut ? releaseLabel(release) : null
  const status = label ? { text: label, tone: 'text-sky-300' } : statusText(request, stuck)
  const kind = isTv ? 'tv' : 'movie'
  const { data: backdrop } = useBackdrop(kind, request.tmdb_id)
  const { data: logo } = useTitleLogo(kind, request.tmdb_id)
  const link = isTv
    ? ({ to: '/tv/$tvId', params: { tvId: String(request.tmdb_id) } } as const)
    : ({ to: '/movie/$movieId', params: { movieId: String(request.tmdb_id) } } as const)

  return (
    <li className="group flex items-center gap-4 py-3">
      <Link
        {...link}
        className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-md bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-52"
      >
        {backdrop !== undefined && (
          <img
            src={backdrop ? posterUrl(backdrop, 'w780') : posterUrl(request.poster_path, 'w342')}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        {backdrop && logo && (
          <>
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
            <img
              src={posterUrl(logo.file_path, 'w342')}
              alt=""
              loading="lazy"
              className="absolute bottom-2 left-2.5 max-h-[40%] max-w-[65%] object-contain object-left-bottom drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
            />
          </>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <div className="flex items-baseline justify-between gap-4">
          <Link
            {...link}
            className="truncate text-base font-medium outline-none hover:underline focus-visible:underline"
          >
            {request.title}
          </Link>
          <span className={`shrink-0 text-sm ${status.tone}`}>{status.text}</span>
        </div>

        <p className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
          {requester !== undefined && (
            <>
              <span className="flex shrink-0 -space-x-1.5">
                {people.slice(0, 4).map((p, i) => (
                  <Avatar key={i} className="size-5 ring-2 ring-background">
                    <AvatarImage src={p?.avatar_url ?? undefined} />
                    <AvatarFallback className="text-[10px]">{(p?.display_name ?? '?')[0]}</AvatarFallback>
                  </Avatar>
                ))}
              </span>
              <span className="truncate font-medium text-foreground/85" title={people.map((p) => p?.display_name ?? t('Alguém')).join(', ')}>
                {people.length === 1
                  ? (requester?.display_name ?? t('Alguém'))
                  : people.length === 2
                    ? t('{a} e {b}', { a: people[0]?.display_name ?? t('Alguém'), b: people[1]?.display_name ?? t('Alguém') })
                    : t('{a} e mais {n}', { a: people[0]?.display_name ?? t('Alguém'), n: String(people.length - 1) })}
              </span>
              <span aria-hidden>·</span>
            </>
          )}
          <span className="truncate">
            {[request.year, isTv ? t('Série') : t('Filme'), t('pedido em {date}', { date: shortDate(request.created_at) })]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </p>

        {request.status === 'downloading' && (
          <DownloadProgress request={request} className="mt-1.5" />
        )}

        {notOut && (
          <p className="text-sm text-muted-foreground">{releaseSentence(release)}</p>
        )}

        {stuck && (
          <p className="text-sm text-amber-400/90">
            {t('Sem versão para baixar ainda. O admin foi avisado.')}
          </p>
        )}
        {request.admin_note && (
          <p className="text-sm text-muted-foreground">
            <span className="text-foreground/80">{t('Admin:')}</span> {request.admin_note}
          </p>
        )}

        {/* Já no servidor não tem o que cancelar. */}
        {request.status !== 'done' && (cancelMode === 'admin' || request.status !== 'rejected') && (
          <CancelLink
            onConfirm={() => cancel.mutate(groupIds ?? request.id)}
            pending={cancel.isPending}
            failed={cancel.isError}
            warnDelete={cancelMode === 'admin' && request.status !== 'rejected'}
          />
        )}
      </div>
    </li>
  )
}

/** Cancelar em dois passos (o segundo clique confirma), sem modal. */
function CancelLink({
  onConfirm,
  pending,
  failed,
  warnDelete,
}: {
  onConfirm: () => void
  pending: boolean
  failed: boolean
  warnDelete: boolean
}) {
  const [confirming, setConfirming] = useState(false)
  const link =
    'text-sm underline-offset-4 hover:underline disabled:opacity-50 disabled:no-underline'

  if (pending) return <p className="mt-1 text-sm text-muted-foreground">{t('Cancelando…')}</p>

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
      {!confirming ? (
        <button type="button" onClick={() => setConfirming(true)} className={`${link} text-muted-foreground hover:text-foreground`}>
          {t('Cancelar pedido')}
        </button>
      ) : (
        <>
          <span className="text-sm text-muted-foreground">
            {warnDelete ? t('Para o download e apaga o arquivo do servidor.') : t('Cancelar este pedido?')}
          </span>
          <button type="button" onClick={onConfirm} className={`${link} font-medium text-red-400`}>
            {t('Confirmar')}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={`${link} text-muted-foreground`}>
            {t('Voltar')}
          </button>
        </>
      )}
      {failed && <span className="text-sm text-red-400">{t('Não deu para cancelar. Tente de novo.')}</span>}
    </div>
  )
}
