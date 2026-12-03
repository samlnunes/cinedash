import { t } from '@/shared/i18n'
import type { Request } from '../types/request.types'

interface DownloadProgressProps {
  request: Pick<Request, 'status' | 'download_progress_pct' | 'download_eta'>
  className?: string
}

// Renderiza barra fina de progresso + % + ETA quando o filme está baixando.
// Só aparece se status === 'downloading' e temos pelo menos progresso ou ETA.
export function DownloadProgress({ request, className = '' }: DownloadProgressProps) {
  if (request.status !== 'downloading') return null

  const pct = request.download_progress_pct
  const eta = request.download_eta
  if (pct == null && !eta) return null

  const pctDisplay = pct ?? 0
  const etaText = formatEta(eta)

  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div
        className="h-1 flex-1 overflow-hidden rounded-full bg-white/15"
        role="progressbar"
        aria-label={t('Progresso do download')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct ?? undefined}
      >
        <div
          className="h-full rounded-full bg-foreground transition-[width] duration-700"
          style={{ width: `${pctDisplay}%` }}
        />
      </div>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {pct != null ? `${pctDisplay}%` : t('Baixando')}
        {etaText && ` · ${etaText}`}
      </span>
    </div>
  )
}

function formatEta(iso: string | null | undefined): string | null {
  if (!iso) return null
  const target = new Date(iso)
  if (Number.isNaN(target.getTime())) return null
  const diffMs = target.getTime() - Date.now()
  if (diffMs <= 0) return t('quase lá')

  const minutes = Math.round(diffMs / 60_000)
  if (minutes < 1) return t('menos de 1 min')
  if (minutes < 60) return `~${minutes} min`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `~${hours}h`
  const days = Math.round(hours / 24)
  return `~${days}d`
}
