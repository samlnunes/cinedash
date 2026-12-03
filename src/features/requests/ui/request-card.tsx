import { X, AlertTriangle, CalendarDays, MessageSquareQuote, ShieldAlert } from 'lucide-react'
import { useNavigate } from '@tanstack/react-router'
import { posterUrl } from '@/shared/api/tmdb/client'
import { Button } from '@/shared/ui/button'
import { cn } from '@/shared/lib/cn'
import { JellyfinBadge } from '@/features/jellyfin'
import type { Request, RequestStatus } from '../types/request.types'
import {
  REQUEST_STATUS_LABELS,
  REQUEST_STATUS_COLORS,
} from '../types/request.types'
import { useCancelRequest } from '../hooks/use-requests'
import { isRequestStuck } from '../lib/request-health'
import { DownloadProgress } from './download-progress'

/** Cor do "ponto" do status e do filete lateral do card. */
const STATUS_ACCENT: Record<RequestStatus, { dot: string; bar: string }> = {
  pending: { dot: 'bg-yellow-500', bar: 'from-yellow-500/70' },
  approved: { dot: 'bg-blue-500', bar: 'from-blue-500/70' },
  downloading: { dot: 'bg-purple-500 animate-pulse', bar: 'from-purple-500/70' },
  done: { dot: 'bg-green-500', bar: 'from-green-500/70' },
  rejected: { dot: 'bg-red-500', bar: 'from-red-500/70' },
}

interface RequestCardProps {
  request: Request
}

export function RequestCard({ request }: RequestCardProps) {
  const cancel = useCancelRequest()
  const canCancel = request.status === 'pending'
  const navigate = useNavigate()
  const isTv = request.media_type === 'tv'
  const stuck = isRequestStuck(request)
  const accent = STATUS_ACCENT[request.status]
  const poster = posterUrl(request.poster_path, 'w342')

  const goToDetails = () => {
    if (isTv) {
      navigate({ to: '/tv/$tvId', params: { tvId: String(request.tmdb_id) } })
    } else {
      navigate({ to: '/movie/$movieId', params: { movieId: String(request.tmdb_id) } })
    }
  }

  return (
    <article className="group relative isolate flex overflow-hidden rounded-2xl border bg-card shadow-lg shadow-black/20 transition-all duration-300 hover:-translate-y-0.5 hover:border-white/20 hover:shadow-2xl hover:shadow-black/40">
      {/* Fundo: pôster desfocado como "backdrop" */}
      <img
        src={poster}
        alt=""
        aria-hidden
        loading="lazy"
        className="pointer-events-none absolute inset-0 -z-10 size-full scale-125 object-cover opacity-20 blur-2xl saturate-150"
      />
      <div className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-card/40 via-card/85 to-card" />
      {/* Filete de status */}
      <div
        aria-hidden
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b to-transparent',
          accent.bar,
        )}
      />

      <button
        type="button"
        onClick={goToDetails}
        aria-label={`Abrir detalhes de ${request.title}`}
        className="relative m-3 w-28 shrink-0 cursor-pointer self-start overflow-hidden rounded-xl shadow-xl shadow-black/40 ring-1 ring-white/10 outline-none focus-visible:ring-2 focus-visible:ring-ring sm:m-4 sm:w-32"
      >
        <img
          src={poster}
          alt=""
          loading="lazy"
          className="aspect-[2/3] w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </button>

      <div className="flex min-w-0 flex-1 flex-col gap-3 py-4 pr-4 sm:py-5 sm:pr-5">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold',
              REQUEST_STATUS_COLORS[request.status],
            )}
          >
            <span className={cn('size-1.5 rounded-full', accent.dot)} aria-hidden />
            {REQUEST_STATUS_LABELS[request.status]}
          </span>
          <JellyfinBadge tmdbId={request.tmdb_id} />
        </div>

        <div className="min-w-0">
          <button
            type="button"
            onClick={goToDetails}
            className="max-w-full text-left font-heading text-lg font-semibold leading-tight line-clamp-2 transition-colors hover:text-foreground/80 sm:text-xl"
          >
            {request.title}
          </button>
          <p className="mt-1 text-sm text-muted-foreground">
            {[request.year, isTv ? 'Série' : 'Filme'].filter(Boolean).join(' · ')}
          </p>
        </div>

        {request.note && (
          <p className="flex items-start gap-1.5 text-sm italic text-muted-foreground">
            <MessageSquareQuote className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="line-clamp-2">"{request.note}"</span>
          </p>
        )}
        {request.admin_note && (
          <p className="flex items-start gap-1.5 rounded-lg bg-destructive/10 px-2.5 py-1.5 text-sm text-destructive">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span className="line-clamp-2">{request.admin_note}</span>
          </p>
        )}

        <DownloadProgress request={request} />

        {stuck && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-700 dark:text-amber-300"
          >
            <AlertTriangle className="mt-px size-4 shrink-0" aria-hidden />
            <p>
              <span className="font-semibold">Parece travado</span> — nenhum
              release encontrado ainda. O admin foi avisado.
            </p>
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground sm:text-sm">
            <CalendarDays className="size-3.5" aria-hidden />
            Pedido em {new Date(request.created_at).toLocaleDateString('pt-BR')}
          </span>
          {canCancel && (
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={() => cancel.mutate(request.id)}
              disabled={cancel.isPending}
            >
              <X className="size-4" />
              Cancelar
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}
