import { User, Users } from 'lucide-react'
import { posterUrl } from '@/shared/api/tmdb/client'
import type { CastMember } from '@/entities/movie'
import { useState } from 'react'
import { t } from '@/shared/i18n'

interface MovieCastListProps {
  cast: CastMember[]
  defaultLimit?: number
}

export function MovieCastList({ cast, defaultLimit = 12 }: MovieCastListProps) {
  const [limit, setLimit] = useState(defaultLimit)

  if (cast.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-muted/30 py-12 text-muted-foreground">
        <Users className="size-8" />
        <p className="text-base">{t('Elenco indisponível')}</p>
      </div>
    )
  }

  const showingAll = limit >= cast.length

  return (
    <div className="-mx-4 flex snap-x snap-proximity scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 scrollbar-none sm:-mx-[4vw] sm:scroll-px-[4vw] sm:px-[4vw] md:gap-5">
      {cast.slice(0, limit).map((member) => (
        <div
          key={member.id}
          className="group w-32 shrink-0 snap-start sm:w-36 md:w-40"
        >
          <div className="aspect-[2/3] overflow-hidden rounded-lg bg-muted ring-1 ring-border/50">
            {member.profile_path ? (
              <img
                src={posterUrl(member.profile_path, 'w185')}
                alt={member.name}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted-foreground">
                <User className="size-10" />
              </div>
            )}
          </div>
          <p className="mt-2 line-clamp-1 text-sm font-semibold leading-tight md:text-base">
            {member.name}
          </p>
          {member.character && (
            <p className="mt-0.5 line-clamp-2 text-sm leading-tight text-muted-foreground">
              {member.character}
            </p>
          )}
        </div>
      ))}

      {cast.length > defaultLimit && (
        <div className="w-32 shrink-0 snap-start sm:w-36 md:w-40">
          <button
            type="button"
            onClick={() => setLimit(showingAll ? defaultLimit : cast.length)}
            className="flex aspect-[2/3] w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/30 text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
          >
            <Users className="size-7" />
            <span className="text-sm font-semibold md:text-base">
              {showingAll ? t('Ver menos') : t('Ver todos')}
            </span>
            {!showingAll && (
              <span className="text-xs">
                {cast.length - limit === 1
                  ? t('+{n} pessoa', { n: cast.length - limit })
                  : t('+{n} pessoas', { n: cast.length - limit })}
              </span>
            )}
          </button>
        </div>
      )}
    </div>
  )
}
