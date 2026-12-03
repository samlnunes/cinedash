import { useQuery } from '@tanstack/react-query'
import { tmdbFetch } from '@/shared/api/tmdb/client'
import { cn } from '@/shared/lib/cn'
import { t } from '@/shared/i18n'

/** Cores oficiais da Classificação Indicativa (ClassInd). */
const STYLES: Record<string, string> = {
  L: 'bg-[#00a651] text-white',
  '10': 'bg-[#0095da] text-white',
  '12': 'bg-[#ffcc00] text-black',
  '14': 'bg-[#f58220] text-white',
  '16': 'bg-[#ed1c24] text-white',
  '18': 'bg-black text-white ring-1 ring-white/60',
}

/** Normaliza "AL", "Livre", "16 anos"... para L/10/12/14/16/18. */
export function normalizeRating(raw: string | null | undefined): string | null {
  if (!raw) return null
  const v = raw.trim().toUpperCase()
  if (v === 'L' || v === 'AL' || v.startsWith('LIVRE')) return 'L'
  const n = v.match(/\d+/)?.[0]
  return n && STYLES[n] ? n : null
}

/** Quadrado da classificação indicativa, como a Netflix mostra. */
export function AgeRatingBadge({ rating, className }: { rating: string | null | undefined; className?: string }) {
  const r = normalizeRating(rating)
  if (!r) return null
  return (
    <span
      title={r === 'L' ? t('Livre para todos os públicos') : t('Não recomendado para menores de {n} anos', { n: r })}
      className={cn(
        'inline-flex size-7 shrink-0 items-center justify-center rounded-[4px] text-sm font-extrabold leading-none',
        STYLES[r],
        className,
      )}
    >
      {r}
    </span>
  )
}

interface ReleaseDates {
  results: { iso_3166_1: string; release_dates: { certification: string }[] }[]
}
interface ContentRatings {
  results: { iso_3166_1: string; rating: string }[]
}

/** Classificação no Brasil (TMDB), para filme ou série. */
export function useAgeRating(mediaType: 'movie' | 'tv', id: number | null | undefined) {
  return useQuery({
    queryKey: ['age-rating', mediaType, id],
    enabled: !!id,
    staleTime: 1000 * 60 * 60 * 24,
    queryFn: async () => {
      if (mediaType === 'tv') {
        const d = await tmdbFetch<ContentRatings>(`/tv/${id}/content_ratings`)
        return d.results.find((r) => r.iso_3166_1 === 'BR')?.rating ?? null
      }
      const d = await tmdbFetch<ReleaseDates>(`/movie/${id}/release_dates`)
      const br = d.results.find((r) => r.iso_3166_1 === 'BR')
      return br?.release_dates.map((x) => x.certification).find(Boolean) ?? null
    },
  })
}

/** Busca a classificação BR do título e mostra o quadrado (nada se não houver). */
export function AgeRating({ mediaType, id, className }: { mediaType: 'movie' | 'tv'; id: number; className?: string }) {
  const { data } = useAgeRating(mediaType, id)
  return <AgeRatingBadge rating={data} className={className} />
}
