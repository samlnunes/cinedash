import { Link } from '@tanstack/react-router'
import { posterUrl } from '@/shared/api/tmdb/client'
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

/** Linha de pedido: pôster pequeno, título, detalhes e o status em texto. */
export function RequestCard({ request }: RequestCardProps) {
  const cancel = useCancelRequest()
  const isTv = request.media_type === 'tv'
  const stuck = isRequestStuck(request)
  const status = statusText(request, stuck)
  const link = isTv
    ? ({ to: '/tv/$tvId', params: { tvId: String(request.tmdb_id) } } as const)
    : ({ to: '/movie/$movieId', params: { movieId: String(request.tmdb_id) } } as const)

  return (
    <li className="group flex gap-4 py-4 sm:gap-5">
      <Link {...link} className="shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md">
        <img
          src={posterUrl(request.poster_path, 'w185')}
          alt=""
          loading="lazy"
          className="aspect-[2/3] w-14 rounded-md bg-muted object-cover transition-opacity group-hover:opacity-90 sm:w-16"
        />
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <div className="flex items-baseline justify-between gap-4">
          <Link
            {...link}
            className="truncate text-base font-medium outline-none hover:underline focus-visible:underline sm:text-lg"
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
          <DownloadProgress request={request} className="mt-2 max-w-md" />
        )}

        {stuck && (
          <p className="text-sm text-amber-400/90">
            Ainda sem versão disponível para baixar. O admin já foi avisado.
          </p>
        )}
        {request.admin_note && (
          <p className="text-sm text-muted-foreground">
            <span className="text-foreground/80">Admin:</span> {request.admin_note}
          </p>
        )}
        {request.note && (
          <p className="line-clamp-1 text-sm italic text-muted-foreground">“{request.note}”</p>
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
