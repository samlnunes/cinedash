import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { posterUrl } from '@/shared/api/tmdb/client'
import { movieQueries, type Movie } from '@/entities/movie'
import { RequestButton } from '@/features/requests'
import { t, uiLocale } from '@/shared/i18n'

// Mesma grade da "Minha lista", para as páginas conversarem entre si.
const GRID =
  'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7'

export function UpcomingDashboard() {
  const [page, setPage] = useState(1)
  const { data, isLoading } = useQuery(movieQueries.upcoming(page))

  const goTo = (p: number) => {
    setPage(p)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title={t('Em breve')}
        subtitle={t('Filmes que ainda não estrearam. Peça agora e ele chega ao servidor assim que lançar.')}
      />

      {isLoading && (
        <div className={GRID}>
          {Array.from({ length: 14 }, (_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[2/3] animate-pulse rounded-xl bg-muted" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-8 animate-pulse rounded-md bg-muted" />
            </div>
          ))}
        </div>
      )}

      {data && data.results.length > 0 && (
        <>
          <div className={GRID}>
            {data.results.map((movie) => (
              <UpcomingCard key={movie.id} movie={movie} />
            ))}
          </div>

          {data.total_pages > 1 && (
            <nav className="flex items-center justify-center gap-3 pt-2" aria-label={t('Paginação')}>
              <Button variant="outline" onClick={() => goTo(Math.max(1, page - 1))} disabled={page <= 1}>
                <ChevronLeft className="size-4" />
                {t('Anterior')}
              </Button>
              <span className="min-w-16 text-center text-sm tabular-nums text-muted-foreground">
                {t('{page} de {total}', { page, total: data.total_pages })}
              </span>
              <Button
                variant="outline"
                onClick={() => goTo(Math.min(data.total_pages, page + 1))}
                disabled={page >= data.total_pages}
              >
                {t('Próxima')}
                <ChevronRight className="size-4" />
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}

function releaseLabel(date: string | undefined) {
  if (!date) return null
  const d = new Date(`${date}T12:00:00`)
  const days = Math.ceil((d.getTime() - Date.now()) / 86_400_000)
  const day = d.toLocaleDateString(uiLocale(), { day: '2-digit', month: 'short' }).replace('.', '')
  if (days <= 0) return { day, rel: t('Já estreou') }
  if (days === 1) return { day, rel: t('Amanhã') }
  if (days < 30) return { day, rel: t('Em {n} dias', { n: days }) }
  return { day, rel: d.getFullYear() !== new Date().getFullYear() ? String(d.getFullYear()) : null }
}

function UpcomingCard({ movie }: { movie: Movie }) {
  const release = releaseLabel(movie.release_date)
  return (
    <article className="group flex h-full flex-col">
      <Link
        to="/movie/$movieId"
        params={{ movieId: String(movie.id) }}
        className="relative block aspect-[2/3] overflow-hidden rounded-xl bg-muted shadow-lg shadow-black/30 ring-1 ring-white/5 outline-none transition-all duration-300 group-hover:shadow-2xl group-hover:shadow-black/50 group-hover:ring-white/20 focus-visible:ring-2 focus-visible:ring-ring md:group-hover:-translate-y-1"
      >
        {movie.poster_path ? (
          <img
            src={posterUrl(movie.poster_path, 'w342')}
            alt={movie.title}
            loading="lazy"
            className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center p-3 text-center text-sm text-muted-foreground">
            {movie.title}
          </span>
        )}
        {release && (
          <span className="absolute left-2 top-2 flex flex-col items-start rounded-lg bg-black/70 px-2 py-1 leading-tight text-white backdrop-blur-sm">
            <span className="text-sm font-bold uppercase">{release.day}</span>
            {release.rel && <span className="text-[10px] font-medium text-orange-300">{release.rel}</span>}
          </span>
        )}
        {movie.vote_average > 0 && (
          <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
            <Star className="size-3 fill-yellow-400 text-yellow-400" />
            {movie.vote_average.toFixed(1)}
          </span>
        )}
      </Link>
      <h3 className="mt-3 line-clamp-2 text-[15px] font-semibold leading-snug">{movie.title}</h3>
      <div className="mt-auto pt-2">
        <RequestButton movie={movie} />
      </div>
    </article>
  )
}
