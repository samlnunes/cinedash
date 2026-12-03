import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { posterUrl, tmdbFetch } from '@/shared/api/tmdb/client'
import { useTitleLogo } from '@/features/movie-details'
import type { Request } from '../types/request.types'
import { useCancelRequest } from '../hooks/use-requests'
import { isRequestStuck } from '../lib/request-health'
import { DownloadProgress } from './download-progress'

interface RequestCardProps {
  request: Request
}

function shortDate(iso: string) {
  const d = new Date(iso)
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d
    .toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
    .replace('.', '')
}

/** Status em texto simples, à direita da linha. */
function statusText(request: Request, stuck: boolean) {
  switch (request.status) {
    case 'pending':
      return { text: 'Aguardando aprovação', tone: 'text-muted-foreground' }
    case 'approved':
      return stuck
        ? { text: 'Procurando', tone: 'text-amber-400' }
        : { text: 'Na fila', tone: 'text-muted-foreground' }
    case 'downloading':
      return { text: 'Baixando', tone: 'text-foreground' }
    case 'done':
      return { text: 'Disponível', tone: 'text-emerald-400' }
    case 'rejected':
      return { text: 'Recusado', tone: 'text-red-400' }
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
export function RequestCard({ request }: RequestCardProps) {
  const cancel = useCancelRequest()
  const isTv = request.media_type === 'tv'
  const stuck = isRequestStuck(request)
  const status = statusText(request, stuck)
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

        <p className="text-sm text-muted-foreground">
          {[request.year, isTv ? 'Série' : 'Filme', `pedido em ${shortDate(request.created_at)}`]
            .filter(Boolean)
            .join(' · ')}
        </p>

        {request.status === 'downloading' && (
          <DownloadProgress request={request} className="mt-1.5" />
        )}

        {stuck && (
          <p className="text-sm text-amber-400/90">
            Sem versão para baixar ainda. O admin foi avisado.
          </p>
        )}
        {request.admin_note && (
          <p className="text-sm text-muted-foreground">
            <span className="text-foreground/80">Admin:</span> {request.admin_note}
          </p>
        )}

        {request.status === 'pending' && (
          <button
            type="button"
            onClick={() => cancel.mutate(request.id)}
            disabled={cancel.isPending}
            className="mt-1 self-start text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50"
          >
            Cancelar pedido
          </button>
        )}
      </div>
    </li>
  )
}
