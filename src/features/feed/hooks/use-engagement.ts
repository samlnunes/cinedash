import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/features/auth'

/** Reações rápidas, na ordem em que aparecem. Precisa bater com o CHECK da tabela post_reactions. */
export const REACTIONS = ['😂', '😱', '🔥', '😢', '👎'] as const
export type Reaction = (typeof REACTIONS)[number]

const keys = {
  reactions: (postId: string) => ['feed', 'reactions', postId] as const,
  settings: ['user-settings'] as const,
  leaders: ['feed', 'leaders'] as const,
  badges: (userId: string) => ['badges', userId] as const,
}

export function usePostReactions(postId: string) {
  const userId = useAuthStore((s) => s.user?.id)
  return useQuery({
    queryKey: keys.reactions(postId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('post_reactions')
        .select('emoji, user_id, profiles(display_name)')
        .eq('post_id', postId)
      if (error) throw error
      return REACTIONS.map((emoji) => {
        const rows = data.filter((r) => r.emoji === emoji)
        return {
          emoji,
          count: rows.length,
          mine: rows.some((r) => r.user_id === userId),
          names: rows.map((r) => (r.profiles as { display_name?: string } | null)?.display_name ?? ''),
        }
      })
    },
    enabled: !!userId,
    staleTime: 1000 * 30,
  })
}

export function useToggleReaction() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)
  return useMutation({
    mutationFn: async ({ postId, emoji, mine }: { postId: string; emoji: Reaction; mine: boolean }) => {
      const q = mine
        ? supabase.from('post_reactions').delete().eq('post_id', postId).eq('user_id', userId!).eq('emoji', emoji)
        : supabase.from('post_reactions').insert({ post_id: postId, user_id: userId!, emoji })
      const { error } = await q
      if (error) throw error
    },
    onSuccess: (_, { postId }) => queryClient.invalidateQueries({ queryKey: keys.reactions(postId) }),
  })
}

/** Nota dada direto no post automático "assistiu": grava no post e em ratings (a nota do filme). */
export function useRateWatchedPost() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)
  return useMutation({
    mutationFn: async ({ postId, tmdbId, rating }: { postId: string; tmdbId: number; rating: number }) => {
      const { error } = await supabase.from('posts').update({ rating }).eq('id', postId).eq('user_id', userId!)
      if (error) throw error
      const { error: e2 } = await supabase
        .from('ratings')
        .upsert(
          { user_id: userId!, tmdb_id: tmdbId, rating, updated_at: new Date().toISOString() },
          { onConflict: 'user_id,tmdb_id' },
        )
      if (e2) throw e2
    },
    onSuccess: (_, { tmdbId }) => {
      queryClient.invalidateQueries({ queryKey: ['feed'] })
      queryClient.invalidateQueries({ queryKey: ['ratings', tmdbId] })
    },
  })
}

export interface UserSettings {
  auto_post: boolean
  whatsapp: string | null
  whatsapp_optin: boolean
}
const DEFAULT_SETTINGS: UserSettings = { auto_post: true, whatsapp: null, whatsapp_optin: false }

export function useMySettings() {
  const userId = useAuthStore((s) => s.user?.id)
  return useQuery({
    queryKey: keys.settings,
    queryFn: async (): Promise<UserSettings> => {
      const { data, error } = await supabase
        .from('user_settings')
        .select('auto_post, whatsapp, whatsapp_optin')
        .eq('user_id', userId!)
        .maybeSingle()
      if (error) throw error
      return data ?? DEFAULT_SETTINGS
    },
    enabled: !!userId,
  })
}

export function useUpdateSettings() {
  const queryClient = useQueryClient()
  const userId = useAuthStore((s) => s.user?.id)
  return useMutation({
    mutationFn: async (patch: Partial<UserSettings>) => {
      const { error } = await supabase
        .from('user_settings')
        .upsert({ user_id: userId!, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })
      if (error) throw error
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.settings }),
  })
}

interface WatchedMeta {
  episodes?: unknown[]
}

function watchedUnits(meta: unknown): number {
  const eps = (meta as WatchedMeta | null)?.episodes
  return Array.isArray(eps) && eps.length > 0 ? eps.length : 1
}

export interface Leader {
  user_id: string
  display_name: string
  avatar_url: string | null
  value: number
}

/** Destaques do mês: quem mais assistiu, quem mais deu nota e quem mais comentou. */
export function useMonthlyLeaders() {
  return useQuery({
    queryKey: keys.leaders,
    queryFn: async () => {
      const start = new Date()
      start.setDate(1)
      start.setHours(0, 0, 0, 0)
      const since = start.toISOString()
      const [posts, comments] = await Promise.all([
        supabase
          .from('posts')
          .select('user_id, kind, rating, meta, profiles(display_name, avatar_url)')
          .gte('created_at', since)
          .in('kind', ['manual', 'watched']),
        supabase
          .from('post_comments')
          .select('user_id, profiles(display_name, avatar_url)')
          .gte('created_at', since),
      ])
      if (posts.error) throw posts.error
      if (comments.error) throw comments.error

      const tally = (
        rows: { user_id: string; profiles: unknown }[],
        score: (r: never) => number,
      ): Leader | null => {
        const m = new Map<string, Leader>()
        for (const r of rows) {
          const v = score(r as never)
          if (!v) continue
          const p = r.profiles as { display_name?: string; avatar_url?: string | null } | null
          const cur = m.get(r.user_id) ?? {
            user_id: r.user_id,
            display_name: p?.display_name ?? '',
            avatar_url: p?.avatar_url ?? null,
            value: 0,
          }
          cur.value += v
          m.set(r.user_id, cur)
        }
        return [...m.values()].sort((a, b) => b.value - a.value)[0] ?? null
      }

      return {
        watcher: tally(posts.data, (r: { kind: string; meta: unknown }) =>
          r.kind === 'watched' ? watchedUnits(r.meta) : 0,
        ),
        critic: tally(posts.data, (r: { rating: number | null }) => (r.rating && r.rating > 0 ? 1 : 0)),
        talker: tally(comments.data, () => 1),
      }
    },
    staleTime: 1000 * 60 * 5,
  })
}

export interface Badge {
  id: string
  emoji: string
  title: string
  hint: string
  earned: boolean
  progress: number
  goal: number
}

/** Conquistas de uma pessoa, calculadas do que ela já fez no CineDash. */
export function useBadges(userId: string | undefined) {
  return useQuery({
    queryKey: keys.badges(userId ?? ''),
    queryFn: async () => {
      const [posts, comments, requests] = await Promise.all([
        supabase.from('posts').select('kind, media_type, rating, meta').eq('user_id', userId!),
        supabase.from('post_comments').select('id', { count: 'exact', head: true }).eq('user_id', userId!),
        supabase.from('requests').select('id', { count: 'exact', head: true }).eq('user_id', userId!).eq('status', 'done'),
      ])
      if (posts.error) throw posts.error
      const p = posts.data
      const movies = p.filter((x) => x.kind === 'watched' && x.media_type === 'movie').length
      const episodes = p
        .filter((x) => x.kind === 'watched' && x.media_type === 'tv')
        .reduce((n, x) => n + watchedUnits(x.meta), 0)
      const rated = p.filter((x) => x.rating && x.rating > 0).length
      const written = p.filter((x) => x.kind === 'manual').length
      const nComments = comments.count ?? 0
      const nRequests = requests.count ?? 0

      const b = (id: string, emoji: string, title: string, hint: string, progress: number, goal: number): Badge => ({
        id, emoji, title, hint, progress: Math.min(progress, goal), goal, earned: progress >= goal,
      })
      return [
        b('first-post', '🍿', 'Estreia', 'Publique sua primeira opinião', written, 1),
        b('cinephile', '🎬', 'Cinéfilo', 'Assista 10 filmes', movies, 10),
        b('cinephile-50', '🏆', 'Cinéfilo de carteirinha', 'Assista 50 filmes', movies, 50),
        b('binge', '📺', 'Maratonista', 'Assista 50 episódios', episodes, 50),
        b('critic', '⭐', 'Crítico', 'Dê nota para 10 títulos', rated, 10),
        b('talker', '💬', 'Papo bom', 'Faça 20 comentários', nComments, 20),
        b('curator', '📦', 'Curador', 'Tenha 5 pedidos atendidos', nRequests, 5),
      ]
    },
    enabled: !!userId,
    staleTime: 1000 * 60,
  })
}
