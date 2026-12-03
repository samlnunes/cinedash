import { describe, it, expect } from 'vitest'
import { selectTrailer } from './use-movie-details-query'
import type { MovieVideo } from '@/entities/movie'

function makeVideo(overrides: Partial<MovieVideo> = {}): MovieVideo {
  return {
    id: 'v1',
    key: 'abc123',
    name: 'Video',
    site: 'YouTube',
    type: 'Trailer',
    official: false,
    ...overrides,
  }
}

describe('selectTrailer', () => {
  it('retorna null quando não há vídeos', () => {
    expect(selectTrailer([])).toBeNull()
  })

  it('retorna null quando não há vídeos do YouTube', () => {
    const videos = [makeVideo({ site: 'Vimeo' })]
    expect(selectTrailer(videos)).toBeNull()
  })

  it('prioriza trailer oficial do YouTube', () => {
    const official = makeVideo({ id: 'off', official: true, key: 'official' })
    const unofficial = makeVideo({ id: 'unoff', official: false, key: 'unoff' })
    expect(selectTrailer([unofficial, official])).toBe(official)
  })

  it('usa trailer não-oficial quando não há oficial', () => {
    const trailer = makeVideo({ official: false, key: 't1' })
    expect(selectTrailer([trailer])).toBe(trailer)
  })

  it('usa teaser quando não há trailer', () => {
    const teaser = makeVideo({ type: 'Teaser', key: 'teaser1' })
    const featurette = makeVideo({ type: 'Featurette', key: 'feat1' })
    expect(selectTrailer([featurette, teaser])).toBe(teaser)
  })

  it('usa primeiro vídeo YouTube como fallback final', () => {
    const clip = makeVideo({ type: 'Clip', key: 'clip1' })
    expect(selectTrailer([clip])).toBe(clip)
  })

  it('ignora vídeos não-YouTube ao escolher trailer', () => {
    const vimeo = makeVideo({ site: 'Vimeo', type: 'Trailer', official: true, id: 'vim' })
    const ytClip = makeVideo({ type: 'Clip', key: 'yt1', id: 'yt1' })
    expect(selectTrailer([vimeo, ytClip])).toBe(ytClip)
  })
})

describe('selectTrailer — idioma', () => {
  const en = makeVideo({ id: 'en', key: 'en', official: true, iso_639_1: 'en', iso_3166_1: 'US' })
  const ptPT = makeVideo({ id: 'pt', key: 'pt', official: true, iso_639_1: 'pt', iso_3166_1: 'PT' })
  const leg = makeVideo({ id: 'leg', key: 'leg', name: 'Trailer Oficial Legendado', official: true, iso_639_1: 'pt', iso_3166_1: 'BR' })
  const dub = makeVideo({ id: 'dub', key: 'dub', name: 'Trailer Oficial Dublado', official: true, iso_639_1: 'pt', iso_3166_1: 'BR' })

  it('áudio em português primeiro: dublado BR > BR sem rótulo > Portugal > legendado > inglês', () => {
    const legPT = makeVideo({ id: 'lpt', key: 'lpt', name: 'Trailer Oficial Legendado', official: true, iso_639_1: 'pt', iso_3166_1: 'PT' })
    const br = makeVideo({ id: 'br', key: 'br', name: 'Trailer Oficial', official: true, iso_639_1: 'pt', iso_3166_1: 'BR' })
    expect(selectTrailer([en, ptPT, br, legPT, leg, dub])).toBe(dub)
    expect(selectTrailer([en, ptPT, br, legPT, leg])).toBe(br)
    expect(selectTrailer([en, ptPT, legPT, leg])).toBe(ptPT)
    expect(selectTrailer([en, legPT, leg])).toBe(leg)
    expect(selectTrailer([en, legPT])).toBe(legPT)
  })

  it('teaser BR vence trailer em inglês', () => {
    const teaserBR = makeVideo({ id: 't', key: 't', type: 'Teaser', iso_639_1: 'pt', iso_3166_1: 'BR' })
    expect(selectTrailer([en, teaserBR])).toBe(teaserBR)
  })

  it('versão com acessibilidade só entra sem alternativa', () => {
    const acc = makeVideo({ id: 'acc', key: 'acc', name: 'Trailer oficial com acessibilidade', official: true, iso_639_1: 'pt', iso_3166_1: 'BR' })
    expect(selectTrailer([acc, dub])).toBe(dub)
    expect(selectTrailer([acc])).toBe(acc)
  })

  it('bastidores em português não vencem trailer em inglês', () => {
    const bts = makeVideo({ id: 'b', key: 'b', type: 'Behind the Scenes', iso_639_1: 'pt', iso_3166_1: 'BR' })
    expect(selectTrailer([bts, en])).toBe(en)
  })
})
