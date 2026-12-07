import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/features/auth'

export interface ContinueItem {
  jellyfin_id: string
  /** resume = parou no meio; next = próximo episódio */
  kind: 'resume' | 'next'
  media_type: 'movie' | 'tv'
  tmdb_id: number | null
  title: string
  subtitle: string | null
  progress: number
  left_min: number
  /** Caminho de imagem no Jellyfin (prefixar com VITE_JELLYFIN_URL) */
  image: string
  backdrop_path: string | null
  last_played: string | null
}

/** "Continuar assistindo" da pessoa logada (watch_sync.py atualiza a cada 5 min). */
export function useContinueWatching() {
  const userId = useAuthStore((s) => s.user?.id)
  return useQuery({
    queryKey: ['continue-watching', userId],
    enabled: !!userId,
    queryFn: async (): Promise<ContinueItem[]> => {
      const { data, error } = await supabase
        .from('continue_watching')
        .select('items')
        .eq('user_id', userId!)
        .maybeSingle()
      if (error) throw error
      return ((data?.items ?? []) as unknown) as ContinueItem[]
    },
    staleTime: 1000 * 60 * 2,
    refetchOnWindowFocus: true,
  })
}
