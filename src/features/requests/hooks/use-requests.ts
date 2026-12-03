import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuthStore } from '@/features/auth'
import type { RequestInsert } from '../types/request.types'

export const requestKeys = {
  all: ['requests'] as const,
  mine: () => [...requestKeys.all, 'mine'] as const,
  admin: (status?: string) => [...requestKeys.all, 'admin', status] as const,
}

export function useMyRequests() {
  const userId = useAuthStore((s) => s.user?.id)

  return useQuery({
    queryKey: requestKeys.mine(),
    queryFn: async () => {
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

      const { data, error } = await supabase
        .from('requests')
        .select('*')
        .eq('user_id', userId!)
        .or(`status.neq.done,updated_at.gte.${sevenDaysAgo}`)
        .order('created_at', { ascending: false })

      if (error) throw error
      return data
    },
    enabled: !!userId,
  })
}

export function useCreateRequest() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (
      request: Omit<RequestInsert, 'user_id' | 'id' | 'status' | 'created_at' | 'updated_at'>,
    ) => {
      // Delega ao Jellyseerr via edge function (que também grava em `requests`).
      const { data, error } = await supabase.functions.invoke('jellyseerr-request', {
        body: request,
      })

      if (error) throw error
      if (data?.error) throw new Error(data.error)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: requestKeys.all })
    },
  })
}

export function useCancelRequest() {
  const queryClient = useQueryClient()

  return useMutation({
    // Cancela de verdade (Jellyseerr + Radarr/Sonarr, apagando o arquivo) via
    // edge function; ela também apaga o pedido daqui.
    // Vários ids = o mesmo título pedido por mais de uma pessoa (admin): cancela todos.
    mutationFn: async (requestId: string | string[]) => {
      let last: unknown
      for (const id of Array.isArray(requestId) ? requestId : [requestId]) {
        const { data, error } = await supabase.functions.invoke('jellyseerr-cancel', {
          body: { request_id: id },
        })
        if (error) throw error
        if (data?.error) throw new Error(data.error)
        last = data
      }
      return last
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: requestKeys.all })
    },
  })
}

export function useHasRequested(tmdbId: number, mediaType: 'movie' | 'tv' = 'movie') {
  const { data: requests, ...rest } = useMyRequests()
  // filme e série podem ter o mesmo id numérico no TMDB
  const existing =
    requests?.find((r) => r.tmdb_id === tmdbId && (r.media_type ?? 'movie') === mediaType) ?? null
  return { data: existing, ...rest }
}
