import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/features/auth'

export interface ReviewPoster {
  tmdb_id: number | null
  media_type: 'movie' | 'tv'
  title: string
  poster_path: string | null
}

export interface GroupReview {
  year: number
  arrivals: { total: number; movies: number; series: number; by_month: Record<string, number>; latest: ReviewPoster[] }
  library_total: number
  watch: { hours: number; titles: number; episodes: number; movies: number; people: number }
  most_watched: (ReviewPoster & { viewers: number })[]
  top_genres: string[]
  requests: { total: number; done: number; top: (ReviewPoster & { count: number })[] }
  feed: {
    posts: number
    comments: number
    reactions: number
    top_post: (ReviewPoster & { author: string | null; reactions: number }) | null
  }
  most_active: { name: string; count: number }[]
}

export interface PersonalReview {
  name: string
  hours: number
  movies: number
  episodes: number
  titles: ReviewPoster[]
  top_genre: string | null
  busiest_month: string | null
  requests: number
  requests_done: number
  ratings: number
  avg_rating: number | null
  posts: number
  comments: number
  reactions_received: number
  match: { name: string; pct: number } | null
}

/** Retrospectiva do ano (watch_sync.py review): a do grupo e a da pessoa logada, se houver. */
export function useYearReview(year: number) {
  const userId = useAuthStore((s) => s.user?.id)
  return useQuery({
    queryKey: ['year-review', year, userId],
    queryFn: async () => {
      const { data, error } = await supabase.from('year_review').select('user_id,data').eq('year', year)
      if (error) throw error
      const rows = data ?? []
      return {
        group: (rows.find((r) => r.user_id === null)?.data ?? null) as unknown as GroupReview | null,
        me: (rows.find((r) => r.user_id === userId)?.data ?? null) as unknown as PersonalReview | null,
      }
    },
    staleTime: 1000 * 60 * 30,
  })
}
