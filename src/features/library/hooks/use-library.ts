import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

/** Um título do acervo do servidor (tabela library_items, espelhada por cinedash-ops/library_sync.py). */
export interface LibraryItem {
  jellyfin_id: string
  media_type: 'movie' | 'tv'
  collection: string
  tmdb_id: number | null
  title: string
  year: number | null
  overview: string | null
  genres: string[]
  rating: number | null
  runtime_min: number | null
  seasons: number | null
  official_rating: string | null
  poster_path: string | null
  backdrop_path: string | null
  added_at: string
  viewers: number
  /** Resumo do arquivo (library_sync.py): resolução, HDR, Atmos, canais, PT. */
  quality: LibraryQuality | null
}

export interface LibraryQuality {
  res?: '4K' | '1080p' | '720p' | 'SD'
  hdr?: string | null
  atmos?: boolean
  channels?: string | null
  dub_pt?: boolean
  sub_pt?: boolean
}

/** O acervo inteiro (é pequeno: filtros e ordenação ficam no navegador). */
export function useLibrary() {
  return useQuery({
    queryKey: ['library'],
    queryFn: async (): Promise<LibraryItem[]> => {
      const { data, error } = await supabase
        .from('library_items')
        .select('*')
        .order('added_at', { ascending: false })
      if (error) throw error
      return (data ?? []) as unknown as LibraryItem[]
    },
    staleTime: 1000 * 60 * 5,
  })
}
