import { useState } from 'react'
import { cn } from '@/shared/lib/cn'
import { t } from '@/shared/i18n'

interface ExpandableOverviewProps {
  text: string
  className?: string
}

/** Sinopse limitada a 3 linhas, com "Ler mais" quando é longa. */
export function ExpandableOverview({ text, className }: ExpandableOverviewProps) {
  const [expanded, setExpanded] = useState(false)

  if (!text) {
    return (
      <p className={cn('text-base italic text-white/70', className)}>
        {t('Sinopse indisponível.')}
      </p>
    )
  }

  const isLong = text.length > 220

  return (
    <div className={className}>
      <p
        className={cn(
          'text-base leading-relaxed text-white/85 md:text-lg',
          !expanded && 'line-clamp-3',
        )}
      >
        {text}
      </p>
      {isLong && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1 cursor-pointer text-sm font-semibold text-white/90 underline-offset-4 hover:underline"
        >
          {expanded ? t('Mostrar menos') : t('Ler mais')}
        </button>
      )}
    </div>
  )
}
