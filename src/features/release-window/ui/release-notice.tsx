import { Clapperboard } from 'lucide-react'
import { t, uiLocale } from '@/shared/i18n'
import { cn } from '@/shared/lib/cn'
import type { ReleaseInfo } from '../model'
import { useMovieRelease } from '../model'

function fmt(d: Date) {
  const sameYear = d.getFullYear() === new Date().getFullYear()
  return d
    .toLocaleDateString(uiLocale(), { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
    .replace('.', '')
}

/** Selo curto para o status do pedido ("Nos cinemas", "Em breve"). */
export function releaseLabel(info: ReleaseInfo | undefined): string | null {
  if (!info) return null
  if (info.inTheaters) return t('Nos cinemas')
  if (info.comingBR || (info.phase === 'upcoming' && !info.abroad)) return t('Em breve')
  if (info.phase === 'cinemas' && info.abroad) return t('Nos cinemas lá fora')
  return null
}

/** Frase explicando quando o filme pode chegar ao servidor. */
export function releaseSentence(info: ReleaseInfo | undefined): string | null {
  if (!info || info.phase === 'released') return null
  const digital = info.digital && info.digital > new Date()
    ? t('digital previsto para {date}', { date: fmt(info.digital) })
    : t('ainda sem data para o digital')
  const when = info.theatrical ? fmt(info.theatrical) : null
  if (!when) return t('Só nos cinemas · {digital}', { digital })
  if (info.abroad) {
    return info.phase === 'upcoming'
      ? t('Estreia nos cinemas lá fora em {date} · {digital}', { date: when, digital })
      : t('Nos cinemas lá fora desde {date}, sem data no Brasil · {digital}', { date: when, digital })
  }
  return info.phase === 'upcoming'
    ? t('Estreia nos cinemas em {date} · {digital}', { date: when, digital })
    : t('Nos cinemas desde {date} · {digital}', { date: when, digital })
}

/** Aviso na página do filme: ainda não dá para assistir em casa. */
export function ReleaseNotice({ movieId, className }: { movieId: number; className?: string }) {
  const { data } = useMovieRelease(movieId)
  const sentence = releaseSentence(data)
  if (!sentence) return null
  return (
    <p className={cn('flex items-start gap-2 text-sm text-white/80 md:text-base', className)}>
      <Clapperboard className="mt-0.5 size-4 shrink-0 text-amber-300 md:size-5" />
      <span>
        {sentence}
        <span className="text-white/60">
          {' '}— {t('pode pedir agora: ele chega ao servidor quando sair em digital.')}
        </span>
      </span>
    </p>
  )
}

/** Só vale olhar filmes recentes ou futuros (evita uma consulta por card antigo). */
function isRecent(releaseDate: string | null | undefined) {
  if (!releaseDate) return true
  return Date.now() - new Date(releaseDate).getTime() < 1000 * 60 * 60 * 24 * 200
}

/** Selo no canto do card/pôster: "Nos cinemas" ou "Em breve". */
export function ReleaseBadge({
  movieId,
  releaseDate,
  className,
}: {
  movieId: number
  /** release_date do TMDB, se já se tem: filme antigo nem consulta. */
  releaseDate?: string | null
  className?: string
}) {
  const { data } = useMovieRelease(isRecent(releaseDate) ? movieId : null)
  const label = releaseLabel(data)
  if (!label) return null
  return (
    <span
      className={cn(
        'pointer-events-none inline-flex items-center gap-1 rounded bg-black/70 px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-sky-200 ring-1 ring-sky-300/40 backdrop-blur-sm',
        className,
      )}
    >
      <Clapperboard className="size-3" />
      {label}
    </span>
  )
}
