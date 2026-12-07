import { useMemo } from 'react'
import { useLibrary, type LibraryItem } from './use-library'

/** Índice "tipo:tmdbId" → item do acervo, para marcar o que já dá pra assistir. */
export function useLibraryIndex() {
  const { data } = useLibrary()
  return useMemo(() => {
    const m = new Map<string, LibraryItem>()
    for (const i of data ?? []) if (i.tmdb_id != null) m.set(`${i.media_type}:${i.tmdb_id}`, i)
    return m
  }, [data])
}

export function useOnServer(tmdbId: number, kind: 'movie' | 'tv'): LibraryItem | undefined {
  return useLibraryIndex().get(`${kind}:${tmdbId}`)
}
