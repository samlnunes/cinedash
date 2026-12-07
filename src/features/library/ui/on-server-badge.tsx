import { Play } from 'lucide-react'
import { t } from '@/shared/i18n'
import { useOnServer } from '../hooks/use-on-server'

interface OnServerBadgeProps {
  tmdbId: number
  kind: 'movie' | 'tv'
  className?: string
}

/** Selo "Disponível": o título já está no servidor. */
export function OnServerBadge({ tmdbId, kind, className = '' }: OnServerBadgeProps) {
  const item = useOnServer(tmdbId, kind)
  if (!item) return null
  return (
    <span
      className={`pointer-events-none inline-flex items-center gap-1 rounded-full bg-emerald-500/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm backdrop-blur-sm ${className}`}
      title={t('Já está no servidor')}
    >
      <Play className="size-2.5 fill-current" aria-hidden />
      {t('Disponível')}
    </span>
  )
}
