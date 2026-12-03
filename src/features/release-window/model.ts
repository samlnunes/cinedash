import { useQueries, useQuery } from '@tanstack/react-query'
import { tmdbFetch } from '@/shared/api/tmdb/client'

interface ReleaseDates {
  results: { iso_3166_1: string; release_dates: { type: number; release_date: string }[] }[]
}

/**
 * Em que pé está o lançamento do filme:
 * - upcoming: ainda não estreou nos cinemas
 * - cinemas: só nos cinemas (sem versão digital, então não há o que baixar)
 * - released: já saiu em digital/físico (ou não dá para saber)
 */
export type ReleasePhase = 'upcoming' | 'cinemas' | 'released'

export interface ReleaseInfo {
  phase: ReleasePhase
  /** Estreia nos cinemas no Brasil (a mais recente já ocorrida, senão a próxima); sem Brasil, a de fora. */
  theatrical: Date | null
  /** Primeiro lançamento digital no mundo, passado ou previsto. */
  digital: Date | null
  /**
   * Em cartaz no Brasil agora (estreou aqui há até 6 semanas, mesmo critério da
   * fileira "O que assistir nos cinemas"), mesmo que já exista versão digital lá fora.
   */
  inTheaters: boolean
  /** O TMDB não tem estreia no Brasil: `theatrical` é a de fora. */
  abroad: boolean
  /** Estreia marcada no Brasil, ainda por vir. */
  comingBR: boolean
}

/** Janela de "em cartaz", igual à da fileira de cinemas da home. */
export const IN_THEATERS_DAYS = 42

// Tipos do TMDB: 1 première, 2 cinema limitado, 3 cinema, 4 digital, 5 físico, 6 TV.
const THEATRICAL = [2, 3]
const HOME = [4, 5, 6]

/**
 * O TMDB manda "2026-12-03T00:00:00.000Z", mas é só um dia, sem hora. Lido como
 * UTC vira 2 de dez 21h no Brasil; aqui vira meia-noite local do próprio dia.
 */
function localDay(iso: string) {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function computeRelease(data: ReleaseDates, now = new Date()): ReleaseInfo {
  const all = data.results.flatMap((c) =>
    c.release_dates.map((r) => ({ country: c.iso_3166_1, type: r.type, date: localDay(r.release_date) })),
  )
  const earliest = (list: typeof all) =>
    list.length ? new Date(Math.min(...list.map((r) => r.date.getTime()))) : null

  const cinema = all.filter((r) => THEATRICAL.includes(r.type))
  const cinemaBR = cinema.filter((r) => r.country === 'BR')
  // Sem data no Brasil, a estreia de fora serve só de referência ("lá fora").
  const abroad = cinemaBR.length === 0
  const theatrical = abroad ? earliest(cinema) : earliest(cinemaBR)
  const home = all.filter((r) => HOME.includes(r.type))
  const homeOut = earliest(home.filter((r) => r.date <= now))
  const digital = homeOut ?? earliest(home)

  // Estreia (ou reestreia) mais recente no Brasil já ocorrida; futura conta como "em breve".
  const latest = (list: typeof all) =>
    list.length ? new Date(Math.max(...list.map((r) => r.date.getTime()))) : null
  const lastRunBR = latest(cinemaBR.filter((r) => r.date <= now))
  const nextBR = earliest(cinemaBR.filter((r) => r.date > now))
  const inTheaters = !!lastRunBR && now.getTime() - lastRunBR.getTime() < IN_THEATERS_DAYS * 864e5

  let phase: ReleasePhase = 'released'
  if (!homeOut && theatrical) {
    if (abroad) phase = theatrical > now ? 'upcoming' : 'cinemas'
    else phase = lastRunBR ? 'cinemas' : 'upcoming'
  }
  // Já tem versão digital mas ainda vai estrear aqui: o selo é "em breve".
  const comingBR = !inTheaters && !!nextBR
  return { phase, theatrical: abroad ? theatrical : (lastRunBR ?? nextBR), digital, inTheaters, abroad, comingBR }
}

const query = (id: number) => ({
  queryKey: ['movie', 'release-dates', id],
  queryFn: async () => computeRelease(await tmdbFetch<ReleaseDates>(`/movie/${id}/release_dates`)),
  staleTime: 1000 * 60 * 60 * 6,
})

export function useMovieRelease(id: number | null | undefined) {
  return useQuery({ ...query(id ?? 0), enabled: !!id })
}

/** Vários filmes de uma vez: mapa tmdbId → lançamento. */
export function useMovieReleases(ids: number[]) {
  const unique = [...new Set(ids)]
  const results = useQueries({ queries: unique.map(query) })
  const map = new Map<number, ReleaseInfo>()
  results.forEach((r, i) => r.data && map.set(unique[i], r.data))
  return map
}
