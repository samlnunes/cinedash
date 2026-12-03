import type { MovieVideo } from '../model/movie.types'
import { isEnglish } from '@/shared/lib/content-language'

/**
 * Parâmetros para pedir vídeos à TMDB. Os trailers brasileiros
 * (dublados/legendados) só vêm quando "pt-BR" é pedido explicitamente;
 * "pt" sozinho traz apenas os de Portugal.
 */
export const VIDEO_LANGUAGE_PARAMS = {
  language: 'pt-BR',
  include_video_language: 'pt-BR,pt,en,null',
} as const

// Menor = melhor. Sempre áudio em português primeiro: dublado BR > BR sem
// rótulo (costuma ser dublado) > dublado Portugal > Portugal sem rótulo >
// legendado BR > legendado Portugal > original (inglês) > outros.
// Versões com audiodescrição/acessibilidade ficam por último.
function languageRank(v: MovieVideo): number {
  const name = v.name ?? ''
  const accessible = /acessibilidade|audiodescri|libras/i.test(name) ? 10 : 0
  // Conteúdo em inglês: trailer original primeiro.
  if (isEnglish()) {
    if (v.iso_639_1 === 'en') return 0 + accessible
    if (!v.iso_639_1) return 1 + accessible
    return 7 + accessible
  }
  const pt = v.iso_639_1 === 'pt'
  const br = v.iso_3166_1 === 'BR'
  if (pt && /dublad/i.test(name)) return (br ? 0 : 2) + accessible
  if (pt && /legendad/i.test(name)) return (br ? 4 : 5) + accessible
  if (pt) return (br ? 1 : 3) + accessible
  if (v.iso_639_1 === 'en' || !v.iso_639_1) return 6 + accessible
  return 7 + accessible
}

function typeRank(v: MovieVideo): number {
  return (v.type === 'Trailer' ? 0 : 2) + (v.official ? 0 : 1)
}

/**
 * Trailers do YouTube em ordem de preferência (idioma, depois tipo).
 * Se não houver trailer nem teaser, devolve o primeiro vídeo do YouTube.
 */
export function rankTrailers(videos: MovieVideo[]): MovieVideo[] {
  const youtube = videos.filter((v) => v.site === 'YouTube')
  const candidates = youtube.filter(
    (v) => v.type === 'Trailer' || v.type === 'Teaser',
  )
  if (candidates.length === 0) return youtube.slice(0, 1)

  return [...candidates].sort(
    (a, b) =>
      languageRank(a) * 10 + typeRank(a) - (languageRank(b) * 10 + typeRank(b)),
  )
}

/** O melhor trailer do YouTube (ver `rankTrailers`). */
export function selectTrailer(videos: MovieVideo[]): MovieVideo | null {
  return rankTrailers(videos)[0] ?? null
}
