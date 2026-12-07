import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'

/** Uma reprodução no momento da amostra (health_mon.py). */
export interface HealthSession {
  id: string
  user: string
  title: string
  client: string
  device: string
  method: 'DirectPlay' | 'DirectStream' | 'Transcode' | string
  paused: boolean
  pos: number
  runtime: number
  source: string
  src_fps: number
  fps?: number
  margin?: number
  hw?: string
  reasons?: string[]
  status: 'ok' | 'slow' | 'stutter'
}

export interface HealthSample {
  ts: string
  cpu_pct: number | null
  load1: number | null
  temp_c: number | null
  ram_pct: number | null
  disk_pct: number | null
  streams: number
  transcodes: number
  sessions: HealthSession[]
}

export interface HealthPoint {
  bucket: string
  cpu_pct: number | null
  temp_c: number | null
  streams: number
  transcodes: number
}

export interface ServerEvent {
  id: number
  ts: string
  kind: string
  severity: 'info' | 'warn' | 'critical'
  title: string
  detail: string | null
  last_seen: string
  count: number
  resolved_at: string | null
  meta: Partial<HealthSession> & Record<string, unknown>
}

/** Última amostra (atualiza a cada 30 s). */
export function useServerNow() {
  return useQuery({
    queryKey: ['server-health', 'now'],
    refetchInterval: 30_000,
    queryFn: async (): Promise<HealthSample | null> => {
      const { data, error } = await supabase.from('server_health').select('*').order('ts', { ascending: false }).limit(1)
      if (error) throw error
      return (data?.[0] as unknown as HealthSample) ?? null
    },
  })
}

/** Série das últimas `hours` horas, de 5 em 5 minutos. */
export function useServerHistory(hours = 24) {
  return useQuery({
    queryKey: ['server-health', 'history', hours],
    refetchInterval: 60_000,
    queryFn: async (): Promise<HealthPoint[]> => {
      const since = new Date(Date.now() - hours * 3600_000).toISOString()
      const { data, error } = await supabase
        .from('server_health_5m')
        .select('*')
        .gte('bucket', since)
        .order('bucket', { ascending: true })
      if (error) throw error
      return (data ?? []) as HealthPoint[]
    },
  })
}

/** Ocorrências dos últimos `days` dias (abertas primeiro). */
export function useServerEvents(days = 7) {
  return useQuery({
    queryKey: ['server-health', 'events', days],
    refetchInterval: 30_000,
    queryFn: async (): Promise<ServerEvent[]> => {
      const since = new Date(Date.now() - days * 86400_000).toISOString()
      const { data, error } = await supabase
        .from('server_events')
        .select('*')
        .gte('ts', since)
        .order('ts', { ascending: false })
        .limit(200)
      if (error) throw error
      return (data ?? []) as unknown as ServerEvent[]
    },
  })
}
