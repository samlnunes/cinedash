import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

interface JellyfinResult {
  available: boolean
  jellyfin_id?: string
}

export interface RecentJellyfinMovie {
  jellyfin_id: string
  tmdb_id: string
  title: string
  year: number | null
  rating: number | null
  added_at: string
}

interface JellyfinLibraryData {
  /** tmdbId → jellyfinId */
  movies: Record<string, string>
  /** tmdbId → jellyfinId (séries; vazio se a função jellyfin-series não existir) */
  tv: Record<string, string>
  recent: RecentJellyfinMovie[]
}

async function fetchJellyfinLibrary(): Promise<JellyfinLibraryData> {
  const [movies, series] = await Promise.all([
    supabase.functions.invoke('jellyfin-list-all'),
    // Séries vêm de outra função; se ela falhar, o resto segue funcionando.
    supabase.functions.invoke('jellyfin-series').catch(() => ({ data: null, error: true })),
  ])

  if (movies.error) throw movies.error
  return {
    movies: movies.data.movies,
    tv: (!series.error && series.data?.tv) || {},
    recent: movies.data.recent ?? [],
  }
}

export function useJellyfinLibrary() {
  return useQuery({
    queryKey: ['jellyfin', 'library'],
    queryFn: fetchJellyfinLibrary,
    staleTime: 1000 * 60 * 10,
  })
}

export function useJellyfinAvailability(
  tmdbId: number,
  kind: 'movie' | 'tv' = 'movie',
): { data: JellyfinResult | undefined; isLoading: boolean } {
  const { data: library, isLoading } = useJellyfinLibrary()

  if (!library) return { data: undefined, isLoading }

  // Filme e série podem ter o mesmo id numérico no TMDB: cada um no seu mapa.
  const jellyfinId = (kind === 'tv' ? library.tv : library.movies)[String(tmdbId)]
  return {
    data: jellyfinId
      ? { available: true, jellyfin_id: jellyfinId }
      : { available: false },
    isLoading: false,
  }
}

export function useJellyfinRecent() {
  const { data: library, isLoading } = useJellyfinLibrary()
  return { data: library?.recent ?? [], isLoading }
}
