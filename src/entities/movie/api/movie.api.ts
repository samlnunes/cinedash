import { tmdbFetch } from '@/shared/api/tmdb/client'
import { VIDEO_LANGUAGE_PARAMS } from '../lib/select-trailer'
import type {
  Genre,
  Movie,
  MovieCreditsResponse,
  MovieDetails,
  MovieVideosResponse,
  PaginatedResponse,
  TvShow,
  TvShowDetails,
  WatchProvidersResponse,
} from '../model/movie.types'

export function getTrendingMovies(page = 1) {
  return tmdbFetch<PaginatedResponse<Movie>>('/trending/movie/day', {
    page,
    language: 'pt-BR',
  })
}

export function getTrendingAll(page = 1) {
  return tmdbFetch<PaginatedResponse<Movie & { media_type: string; name?: string; first_air_date?: string }>>('/trending/all/day', {
    page,
    language: 'pt-BR',
  })
}

export function searchMulti(query: string, page = 1) {
  return tmdbFetch<PaginatedResponse<Movie & { media_type: string; name?: string; first_air_date?: string }>>('/search/multi', {
    query,
    page,
    language: 'pt-BR',
  })
}

export function getPopularMovies(page = 1) {
  return tmdbFetch<PaginatedResponse<Movie>>('/movie/popular', {
    page,
    language: 'pt-BR',
  })
}

export interface DiscoverParams {
  page?: number
  genreId?: number
  year?: number
  minRating?: number
}

export function discoverMovies(params: DiscoverParams = {}) {
  return tmdbFetch<PaginatedResponse<Movie>>('/discover/movie', {
    page: params.page ?? 1,
    with_genres: params.genreId,
    primary_release_year: params.year,
    sort_by: 'popularity.desc',
    language: 'pt-BR',
    'vote_average.gte': params.minRating,
  })
}

export function getTopRatedMovies(page = 1) {
  return tmdbFetch<PaginatedResponse<Movie>>('/movie/top_rated', {
    page,
    language: 'pt-BR',
  })
}

function isoDate(d: Date) {
  return d.toISOString().slice(0, 10)
}

/**
 * Em cartaz no Brasil: estreou (ou reestreou) nos cinemas daqui nas últimas
 * ~6 semanas. Relançamentos entram de propósito.
 */
export function getNowPlayingMovies(page = 1) {
  const today = new Date()
  const addDays = (n: number) => {
    const d = new Date(today)
    d.setDate(d.getDate() + n)
    return d
  }
  return tmdbFetch<PaginatedResponse<Movie>>('/discover/movie', {
    page,
    language: 'pt-BR',
    region: 'BR',
    with_release_type: '2|3',
    'release_date.gte': isoDate(addDays(-42)), // = IN_THEATERS_DAYS do release-window
    'release_date.lte': isoDate(today),
    sort_by: 'popularity.desc',
  })
}

/**
 * Estreias nos cinemas do Brasil nos próximos 6 meses.
 * Não usa /movie/upcoming porque ele inclui relançamentos (ex.: um filme de
 * 2001 remasterizado voltando aos cinemas): aqui o primeiro lançamento
 * mundial também precisa ser recente.
 */
export function getUpcomingMovies(page = 1) {
  const today = new Date()
  const addMonths = (n: number) => {
    const d = new Date(today)
    d.setMonth(d.getMonth() + n)
    return d
  }
  return tmdbFetch<PaginatedResponse<Movie>>('/discover/movie', {
    page,
    language: 'pt-BR',
    region: 'BR',
    with_release_type: '2|3',
    'release_date.gte': isoDate(today),
    'release_date.lte': isoDate(addMonths(6)),
    'primary_release_date.gte': isoDate(addMonths(-3)),
    sort_by: 'popularity.desc',
  })
}

export function searchMovies(query: string, page = 1) {
  return tmdbFetch<PaginatedResponse<Movie>>('/search/movie', {
    query,
    page,
    language: 'pt-BR',
  })
}

export function getMovieGenres() {
  return tmdbFetch<{ genres: Genre[] }>('/genre/movie/list', {
    language: 'pt-BR',
  })
}

export function getMovieDetails(movieId: number) {
  return tmdbFetch<MovieDetails>(`/movie/${movieId}`, {
    language: 'pt-BR',
  })
}

export function getMovieCredits(movieId: number) {
  return tmdbFetch<MovieCreditsResponse>(`/movie/${movieId}/credits`, {
    language: 'pt-BR',
  })
}

export function getMovieVideos(movieId: number) {
  return tmdbFetch<MovieVideosResponse>(`/movie/${movieId}/videos`, {
    ...VIDEO_LANGUAGE_PARAMS,
  })
}

export function getMovieRecommendations(movieId: number) {
  return tmdbFetch<PaginatedResponse<Movie>>(`/movie/${movieId}/recommendations`, {
    language: 'pt-BR',
  })
}

export function getMovieWatchProviders(movieId: number) {
  return tmdbFetch<WatchProvidersResponse>(`/movie/${movieId}/watch/providers`)
}

// TV Shows
export function getTrendingTv(page = 1) {
  return tmdbFetch<PaginatedResponse<TvShow>>('/trending/tv/day', { page, language: 'pt-BR' })
}

export function getPopularTv(page = 1) {
  return tmdbFetch<PaginatedResponse<TvShow>>('/tv/popular', { page, language: 'pt-BR' })
}

export function searchTv(query: string, page = 1) {
  return tmdbFetch<PaginatedResponse<TvShow>>('/search/tv', { query, page, language: 'pt-BR' })
}

export function getTvDetails(tvId: number) {
  return tmdbFetch<TvShowDetails>(`/tv/${tvId}`, { language: 'pt-BR' })
}

export function getTvCredits(tvId: number) {
  return tmdbFetch<MovieCreditsResponse>(`/tv/${tvId}/credits`, { language: 'pt-BR' })
}

export function getTvVideos(tvId: number) {
  return tmdbFetch<MovieVideosResponse>(`/tv/${tvId}/videos`, {
    ...VIDEO_LANGUAGE_PARAMS,
  })
}

export function getTvWatchProviders(tvId: number) {
  return tmdbFetch<WatchProvidersResponse>(`/tv/${tvId}/watch/providers`)
}
