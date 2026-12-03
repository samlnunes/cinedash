import { describe, expect, it } from 'vitest'
import { computeRelease } from './model'

const now = new Date('2026-12-03T15:00:00Z')
const rd = (rows: [string, number, string][]) => ({
  results: Object.entries(
    rows.reduce<Record<string, { type: number; release_date: string }[]>>((acc, [c, type, d]) => {
      ;(acc[c] ??= []).push({ type, release_date: `${d}T00:00:00.000Z` })
      return acc
    }, {}),
  ).map(([iso_3166_1, release_dates]) => ({ iso_3166_1, release_dates })),
})

describe('computeRelease', () => {
  it('em cartaz no Brasil, sem digital', () => {
    const r = computeRelease(rd([['BR', 3, '2026-11-19'], ['US', 3, '2026-11-20']]), now)
    expect(r).toMatchObject({ phase: 'cinemas', inTheaters: true, abroad: false })
  })
  it('estreou lá fora, Brasil só dia 10: em breve, não "nos cinemas"', () => {
    const r = computeRelease(rd([['FR', 3, '2026-12-02'], ['BR', 3, '2026-12-10']]), now)
    expect(r).toMatchObject({ phase: 'upcoming', inTheaters: false, abroad: false })
    expect(r.theatrical?.getDate()).toBe(10)
  })
  it('data do TMDB é o dia local, não UTC (estreia 3/12 não vira 2/12)', () => {
    const r = computeRelease(rd([['BR', 3, '2026-12-03']]), now)
    expect(r.theatrical?.getDate()).toBe(3)
  })
  it('sem data no Brasil: marca como lá fora', () => {
    const r = computeRelease(rd([['FR', 3, '2026-12-02']]), now)
    expect(r).toMatchObject({ phase: 'cinemas', inTheaters: false, abroad: true })
  })
  it('já em digital lá fora mas em cartaz aqui: released + nos cinemas', () => {
    const r = computeRelease(rd([['BR', 3, '2026-11-12'], ['US', 4, '2026-11-03']]), now)
    expect(r).toMatchObject({ phase: 'released', inTheaters: true })
  })
  it('relançamento: vale a reestreia', () => {
    const r = computeRelease(rd([['BR', 3, '2021-10-21'], ['BR', 3, '2026-11-20'], ['US', 4, '2022-01-01']]), now)
    expect(r).toMatchObject({ phase: 'released', inTheaters: true })
  })
})
