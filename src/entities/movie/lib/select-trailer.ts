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

// Menor = melhor. Português sem dublagem primeiro: legendado BR > legendado
// Portugal > BR sem rótulo > Portugal sem rótulo > original (inglês) > dublado.
// Versões com audiodescrição/acessibilidade ficam por último.
function languageRank(v: MovieVideo): number {
  const name = v.name ?? ''
  const accessible = /acessibilidade|audiodescri|libras/i.test(name) ? 10 : 0
  const pt = v.iso_639_1 === 'pt'
  const br = v.iso_3166_1 === 'BR'
  if (pt && /dublad/i.test(name)) return 6 + accessible
  if (pt && /legendad/i.test(name)) return (br ? 0 : 1) + accessible
  if (pt) return (br ? 2 : 3) + accessible
  if (v.iso_639_1 === 'en' || !v.iso_639_1) return 4 + accessible
  return 5 + accessible
}

function typeRank(v: MovieVideo): number {
  return (v.type === 'Trailer' ? 0 : 2) + (v.official ? 0 : 1)
}

/**
 * Escolhe o melhor trailer do YouTube, priorizando o áudio original (legendado).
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
