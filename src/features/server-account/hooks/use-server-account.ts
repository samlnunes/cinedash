import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

/** Usuário do Jellyfin, como a função `jellyfin-users` devolve. */
export interface ServerUser {
  id: string
  name: string
  is_admin: boolean
  disabled: boolean
  last_login: string | null
  last_activity: string | null
}

/** Conta do CineDash e o usuário do Jellyfin ligado a ela. */
export interface SiteAccount {
  id: string
  display_name: string
  avatar_url: string | null
  jellyfin_user_id: string | null
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('jellyfin-users', { body })
  // Erros da função (4xx) chegam em `error.context`; a mensagem útil está no corpo.
  if (error) {
    const ctx = (error as { context?: Response }).context
    const msg = ctx ? await ctx.json().then((j) => j?.error).catch(() => null) : null
    throw new Error(msg ?? error.message)
  }
  if (data?.error) throw new Error(data.error)
  return data as T
}

const keys = {
  me: ['server-account', 'me'] as const,
  list: ['server-account', 'list'] as const,
}

export function useMyServerAccount() {
  return useQuery({
    queryKey: keys.me,
    queryFn: () => call<{ account: ServerUser | null; server_url: string }>({ action: 'me' }),
    staleTime: 60_000,
  })
}

export function useChangeMyServerPassword() {
  return useMutation({
    mutationFn: (password: string) => call<{ ok: true }>({ action: 'my_password', password }),
  })
}

export function useServerUsers() {
  return useQuery({
    queryKey: keys.list,
    queryFn: () =>
      call<{ users: ServerUser[]; accounts: SiteAccount[]; server_url: string }>({ action: 'list' }),
  })
}

/** Ações do admin sobre os usuários do servidor (todas recarregam a lista). */
export function useServerUserAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (
      body:
        | { action: 'create'; name: string; password: string; profile_id?: string }
        | { action: 'set_password'; jellyfin_user_id: string; password: string }
        | { action: 'set_disabled'; jellyfin_user_id: string; disabled: boolean }
        | { action: 'link'; profile_id: string; jellyfin_user_id: string | null },
    ) => call<{ ok?: true; warning?: string }>(body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['server-account'] })
    },
  })
}
