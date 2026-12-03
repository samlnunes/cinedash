import type { MovieVideo } from '../model/movie.types'

/**
 * Parâmetros para pedir vídeos à TMDB. Os trailers brasileiros
 * (dublados/legendados) só vêm quando "pt-BR" é pedido explicitamente;
 * "pt" sozinho traz apenas os de Portugal.
 */
export const VIDEO_LANGUAGE_PARAMS = {
  language: 'pt-BR',
  include_video_language: 'pt-BR,pt,en,null',
} as const

// Menor = melhor. Dublado BR > legendado BR > Portugal > inglês > outros.
function languageRank(v: MovieVideo): number {
  if (v.iso_639_1 === 'pt' && v.iso_3166_1 === 'BR') {
    return /dublad/i.test(v.name) ? 0 : 1
  }
  if (v.iso_639_1 === 'pt') return 2
  if (v.iso_639_1 === 'en' || !v.iso_639_1) return 3
  return 4
}

function typeRank(v: MovieVideo): number {
  return (v.type === 'Trailer' ? 0 : 2) + (v.official ? 0 : 1)
}

/**
 * Escolhe o melhor trailer do YouTube, priorizando português do Brasil.
 * Só trailers e teasers entram na preferência de idioma; se não houver
 * nenhum, usa o primeiro vídeo do YouTube.
 */
export function selectTrailer(videos: MovieVideo[]): MovieVideo | null {
  const youtube = videos.filter((v) => v.site === 'YouTube')
  const candidates = youtube.filter(
    (v) => v.type === 'Trailer' || v.type === 'Teaser',
  )
  if (candidates.length === 0) return youtube[0] ?? null

  return [...candidates].sort(
    (a, b) =>
      languageRank(a) * 10 + typeRank(a) - (languageRank(b) * 10 + typeRank(b)),
  )[0]
}
