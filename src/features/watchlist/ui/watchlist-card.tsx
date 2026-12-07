import { useNavigate } from '@tanstack/react-router'
import { Clock, Star, X } from 'lucide-react'
import { posterUrl } from '@/shared/api/tmdb/client'
import { Button } from '@/shared/ui/button'
import { StarRating } from '@/features/ratings'
import { ReminderButton, useReminder } from '@/features/reminders'
import { useRemoveFromWatchlist } from '../hooks/use-watchlist'
import { OnServerBadge } from '@/features/library'
import type { Database } from '@/lib/database.types'
import { t, uiLocale } from '@/shared/i18n'

type WatchlistItem = Database['public']['Tables']['watchlist']['Row']

interface WatchlistCardProps {
  item: WatchlistItem
}

function formatShortDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(uiLocale(), {
    day: '2-digit',
    month: '2-digit',
  })
}

export function WatchlistCard({ item }: WatchlistCardProps) {
  const remove = useRemoveFromWatchlist()
  const { data: reminder } = useReminder(item.tmdb_id)
  const navigate = useNavigate()
  const isTv = item.media_type === 'tv'
  const addedAt = new Date(item.added_at).toLocaleDateString(uiLocale())

  const goToDetails = () => {
    if (isTv) {
      navigate({ to: '/tv/$tvId', params: { tvId: String(item.tmdb_id) } })
    } else {
      navigate({ to: '/movie/$movieId', params: { movieId: String(item.tmdb_id) } })
    }
  }

  const renderRemoveButton = (withLabel: boolean) => (
    <Button
      variant="ghost"
      size={withLabel ? 'xs' : 'icon-sm'}
      className="text-red-400 hover:bg-red-500/15 hover:text-red-300"
      onClick={() => remove.mutate(item.tmdb_id)}
      disabled={remove.isPending}
      aria-label={t('Remover {title} da lista', { title: item.title })}
      title={t('Remover da lista')}
    >
      <X className={withLabel ? 'size-3' : 'size-4'} />
      {withLabel && t('Remover')}
    </Button>
  )

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[2/3] overflow-hidden rounded-xl bg-muted shadow-lg shadow-black/30 ring-1 ring-white/5 transition-all duration-300 group-hover:shadow-2xl group-hover:shadow-black/50 group-hover:ring-white/20 md:group-hover:-translate-y-1">
        <button
          type="button"
          onClick={goToDetails}
          aria-label={t('Abrir detalhes de {title}', { title: item.title })}
          className="absolute inset-0 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset rounded-xl"
        >
          <img
            src={posterUrl(item.poster_path, 'w342')}
            alt=""
            loading="lazy"
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </button>

        {/* Badges */}
        <div className="pointer-events-none absolute inset-x-2 top-2 flex items-start justify-between gap-2">
          {item.vote_average != null && item.vote_average > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums backdrop-blur-sm">
              <Star className="size-3 fill-yellow-400 text-yellow-400" />
              {item.vote_average.toFixed(1)}
            </span>
          ) : (
            <span />
          )}
          <div className="flex flex-col items-end gap-1">
            <OnServerBadge tmdbId={item.tmdb_id} kind={isTv ? 'tv' : 'movie'} />
            {isTv && (
              <span className="rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-sm">
                {t('Série')}
              </span>
            )}
            {reminder && (
              <span className="inline-flex items-center gap-1 rounded-md bg-orange-500/90 px-1.5 py-0.5 text-xs font-semibold text-white tabular-nums">
                <Clock className="size-3" />
                {formatShortDate(reminder.remind_at)}
              </span>
            )}
          </div>
        </div>

        {/* Painel de ações — aparece no hover/foco em telas md+ */}
        <div className="dark pointer-events-none absolute inset-0 hidden flex-col justify-end bg-gradient-to-t from-black via-black/60 via-45% to-transparent p-3 text-foreground opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100 md:flex">
          <div className="pointer-events-none relative translate-y-2 space-y-2.5 transition-transform duration-300 group-hover:pointer-events-auto group-hover:translate-y-0 group-focus-within:pointer-events-auto group-focus-within:translate-y-0">
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-wider text-white/60">
                {t('Sua nota')}
              </p>
              <StarRating tmdbId={item.tmdb_id} size="sm" />
            </div>
            <p className="text-xs text-white/60">{t('Adicionado em {date}', { date: addedAt })}</p>
            <div className="flex flex-wrap items-center gap-1 border-t border-white/10 pt-2">
              <ReminderButton
                tmdbId={item.tmdb_id}
                title={item.title}
                posterPath={item.poster_path}
              />
              <div className="ml-auto">{renderRemoveButton(true)}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Título */}
      <div className="mt-3 min-w-0 px-0.5">
        <button
          type="button"
          onClick={goToDetails}
          className="block w-full truncate text-left text-sm font-semibold leading-snug transition-colors hover:text-foreground/80 sm:text-base"
          title={item.title}
        >
          {item.title}
        </button>
        <p className="mt-0.5 text-xs text-muted-foreground sm:text-sm">
          {[item.year, isTv ? t('Série') : t('Filme')].filter(Boolean).join(' · ')}
        </p>
      </div>

      {/* Ações sempre visíveis no mobile */}
      <div className="mt-2 space-y-1.5 md:hidden">
        <StarRating tmdbId={item.tmdb_id} size="sm" />
        <div className="flex items-center justify-between gap-1">
          <ReminderButton
            tmdbId={item.tmdb_id}
            title={item.title}
            posterPath={item.poster_path}
          />
          {renderRemoveButton(false)}
        </div>
      </div>
    </article>
  )
}
