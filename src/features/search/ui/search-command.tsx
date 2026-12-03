import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from '@tanstack/react-router'
import { CornerDownLeft, Film, Loader2, Search, Star, X } from 'lucide-react'
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { posterUrl } from '@/shared/api/tmdb/client'
import { searchMulti } from '@/entities/movie/api/movie.api'
import { t } from '@/shared/i18n'

/** Resultado da busca: filme ou série, já normalizado. */
interface SearchResult {
  id: number
  kind: 'movie' | 'tv'
  title: string
  year: string | null
  poster_path: string | null
  vote_average: number
  overview: string
}

interface SearchCommandProps {
  /** Controle externo (ex.: botão de lupa no header). Sem isso, só Ctrl+K. */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

export function SearchCommand({ open: openProp, onOpenChange }: SearchCommandProps = {}) {
  const [openState, setOpenState] = useState(false)
  const open = openProp ?? openState
  const setOpen = useCallback(
    (next: boolean | ((o: boolean) => boolean)) => {
      const value = typeof next === 'function' ? next(open) : next
      setOpenState(value)
      onOpenChange?.(value)
    },
    [open, onOpenChange],
  )
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  const debounceRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Ctrl+K listener
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [setOpen])

  // Reset on open
  useEffect(() => {
    if (open) {
      setQuery('')
      setResults([])
      setSelectedIndex(0)
    }
  }, [open])

  const doSearch = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults([])
      return
    }
    setLoading(true)
    try {
      const data = await searchMulti(q)
      setResults(
        data.results
          .filter((r) => r.media_type === 'movie' || r.media_type === 'tv')
          .slice(0, 8)
          .map((r) => {
            const tv = r.media_type === 'tv'
            const date = tv ? r.first_air_date : r.release_date
            return {
              id: r.id,
              kind: tv ? 'tv' : 'movie',
              title: (tv ? r.name : r.title) ?? r.title ?? '',
              year: date ? date.slice(0, 4) : null,
              poster_path: r.poster_path,
              vote_average: r.vote_average ?? 0,
              overview: r.overview ?? '',
            }
          }),
      )
      setSelectedIndex(0)
    } catch {
      setResults([])
    } finally {
      setLoading(false)
    }
  }, [])

  const handleChange = (value: string) => {
    setQuery(value)
    clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => doSearch(value), 300)
  }

  const goToMovie = (item: SearchResult) => {
    setOpen(false)
    if (item.kind === 'tv') {
      navigate({ to: '/tv/$tvId', params: { tvId: String(item.id) } })
    } else {
      navigate({ to: '/movie/$movieId', params: { movieId: String(item.id) } })
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault()
      goToMovie(results[selectedIndex])
    }
  }

  const showHint = query.length < 2
  const showEmpty = !showHint && results.length === 0 && !loading

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        aria-describedby={undefined}
        className="top-[10vh] translate-y-0 gap-0 overflow-hidden rounded-2xl border-white/10 bg-neutral-950/85 p-0 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:max-w-2xl max-h-[80vh] flex flex-col data-[state=open]:slide-in-from-top-2 [&>button]:hidden"
      >
        <DialogTitle className="sr-only">{t('Buscar filmes e séries')}</DialogTitle>
        <div className="flex items-center gap-3 px-5">
          <Search className="size-5 shrink-0 text-white/50" />
          <Input
            ref={inputRef}
            placeholder={t('Buscar filmes e séries')}
            value={query}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            className="h-16 border-0 bg-transparent px-0 text-lg text-white shadow-none placeholder:text-white/35 focus-visible:ring-0 dark:bg-transparent md:text-lg"
            autoFocus
          />
          {loading ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-white/50" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('')
                setResults([])
                inputRef.current?.focus()
              }}
              className="shrink-0 rounded-full p-1 text-white/50 transition hover:bg-white/10 hover:text-white"
              aria-label={t('Limpar busca')}
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>

        {results.length > 0 && (
          <div className="min-h-0 flex-1 overflow-y-auto border-t border-white/10 p-2">
            {results.map((movie, i) => (
              <button
                key={movie.id}
                onClick={() => goToMovie(movie)}
                onMouseEnter={() => setSelectedIndex(i)}
                className={`flex w-full items-center gap-4 rounded-xl p-2 text-left transition-colors duration-150 ${
                  i === selectedIndex ? 'bg-white/10' : ''
                }`}
              >
                {movie.poster_path ? (
                  <img
                    src={posterUrl(movie.poster_path, 'w185')}
                    alt=""
                    className="aspect-[2/3] w-12 shrink-0 rounded-md object-cover shadow-md"
                  />
                ) : (
                  <div className="flex aspect-[2/3] w-12 shrink-0 items-center justify-center rounded-md bg-white/5">
                    <Film className="size-4 text-white/30" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold text-white">{movie.title}</p>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-white/55">
                    {movie.year && <span>{movie.year}</span>}
                    <span>{movie.kind === 'tv' ? t('Série') : t('Filme')}</span>
                    {movie.vote_average > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-white/80">
                        <Star className="size-3 fill-yellow-400 text-yellow-400" />
                        {movie.vote_average.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {movie.overview && (
                    <p className="mt-1 line-clamp-1 text-xs text-white/40">{movie.overview}</p>
                  )}
                </div>
                <CornerDownLeft
                  className={`size-4 shrink-0 text-white/40 transition-opacity ${
                    i === selectedIndex ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            ))}
          </div>
        )}

        {showEmpty && (
          <div className="border-t border-white/10 px-6 py-10 text-center">
            <p className="text-sm text-white/70">{t('Nada encontrado para “{query}”.', { query })}</p>
            <p className="mt-1 text-xs text-white/40">{t('Confira a grafia ou tente o título original.')}</p>
          </div>
        )}

        {loading && results.length === 0 && (
          <div className="space-y-1 border-t border-white/10 p-2">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex items-center gap-4 p-2">
                <div className="aspect-[2/3] w-12 animate-pulse rounded-md bg-white/10" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-1/2 animate-pulse rounded bg-white/10" />
                  <div className="h-3 w-1/4 animate-pulse rounded bg-white/5" />
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="hidden items-center gap-4 border-t border-white/10 px-5 py-2.5 text-[11px] text-white/40 sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <Kbd>↑</Kbd><Kbd>↓</Kbd> {t('navegar')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>↵</Kbd> {t('abrir')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Kbd>esc</Kbd> {t('fechar')}
          </span>
          {showHint && <span className="ml-auto">{t('Digite pelo menos 2 letras')}</span>}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-white/15 bg-white/5 px-1 font-sans text-[10px] text-white/60">
      {children}
    </kbd>
  )
}
