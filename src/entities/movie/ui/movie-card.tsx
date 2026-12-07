import type { ReactNode } from 'react'
import { Link } from '@tanstack/react-router'
import { Star, Tv } from 'lucide-react'
import { posterUrl } from '@/shared/api/tmdb/client'
import type { Movie } from '../model/movie.types'
import { t } from '@/shared/i18n'
import { markHeroTransition } from '@/shared/lib/view-transition'

interface MovieCardProps {
  movie: Movie & { media_type?: string; name?: string; first_air_date?: string }
  actions?: ReactNode
  posterOverlay?: ReactNode
  /** Selo no canto superior direito do pôster (ex.: Disponível). */
  badge?: ReactNode
}

export function MovieCard({ movie, actions, posterOverlay, badge }: MovieCardProps) {
  const isTv = movie.media_type === 'tv'
  const title = isTv ? (movie.name ?? movie.title) : movie.title
  const date = isTv ? (movie.first_air_date ?? movie.release_date) : movie.release_date
  const year = date?.split('-')[0] ?? '—'
  const rating = movie.vote_average.toFixed(1)
  const linkTo = isTv ? '/tv/$tvId' : '/movie/$movieId'
  const linkParams = isTv ? { tvId: String(movie.id) } : { movieId: String(movie.id) }

  return (
    <article className="group relative flex h-full flex-col">
      <Link
        to={linkTo}
        params={linkParams}
        onClick={markHeroTransition}
        className="relative block aspect-[2/3] overflow-hidden rounded-xl bg-muted shadow-lg shadow-black/30 ring-1 ring-white/5 outline-none transition-all duration-300 group-hover:shadow-2xl group-hover:shadow-black/50 group-hover:ring-white/20 focus-visible:ring-2 focus-visible:ring-ring md:group-hover:-translate-y-1"
      >
        <img
          src={posterUrl(movie.poster_path, 'w342')}
          alt={title}
          loading="lazy"
          className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {isTv && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-medium text-white backdrop-blur-sm">
            <Tv className="size-3" />
            {t('Série')}
          </span>
        )}
        {movie.vote_average > 0 && (
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-0.5 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
            <Star className="size-3 fill-yellow-400 text-yellow-400" />
            {rating}
          </span>
        )}
        {badge && <span className="absolute right-2 top-2">{badge}</span>}
      </Link>
      {posterOverlay && (
        <div className="absolute right-2 top-2 z-10 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          {posterOverlay}
        </div>
      )}

      <h3 className="mt-3 line-clamp-2 text-[15px] font-semibold leading-snug">{title}</h3>
      <p className="mt-0.5 text-sm text-muted-foreground">{year}</p>

      {actions && <div className="mt-auto pt-2">{actions}</div>}
    </article>
  )
}
