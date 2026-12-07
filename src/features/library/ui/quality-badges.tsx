import { Captions, Languages, Server } from 'lucide-react'
import { t } from '@/shared/i18n'
import { useOnServer } from '../hooks/use-on-server'

interface QualityBadgesProps {
  tmdbId: number
  kind: 'movie' | 'tv'
}

const chip =
  'inline-flex items-center gap-1 rounded-md border border-white/20 bg-white/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white backdrop-blur-sm'

/** O que o arquivo do servidor oferece: 4K, Dolby Vision, Atmos, dublado, legenda. */
export function QualityBadges({ tmdbId, kind }: QualityBadgesProps) {
  const item = useOnServer(tmdbId, kind)
  if (!item) return null
  const q = item.quality ?? {}
  return (
    <>
      <span className={`${chip} border-emerald-400/40 bg-emerald-500/20 text-emerald-200`}>
        <Server className="size-3" aria-hidden />
        {t('No servidor')}
      </span>
      {q.res && q.res !== 'SD' && <span className={chip}>{q.res}</span>}
      {q.hdr && <span className={chip}>{q.hdr}</span>}
      {q.atmos ? (
        <span className={chip}>Dolby Atmos</span>
      ) : (
        q.channels && q.channels !== '2.0' && <span className={chip}>{q.channels}</span>
      )}
      {q.dub_pt && (
        <span className={chip}>
          <Languages className="size-3" aria-hidden />
          {t('Dublado')}
        </span>
      )}
      {q.sub_pt && (
        <span className={chip}>
          <Captions className="size-3" aria-hidden />
          {t('Legenda PT-BR')}
        </span>
      )}
    </>
  )
}
