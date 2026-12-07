import type { ReactNode } from 'react'
import { posterUrl } from '@/shared/api/tmdb/client'
import { HeroTrailer } from './movie-trailer'
import { HERO_TRANSITION } from '@/shared/lib/view-transition'

/** Botão principal do hero (branco sólido, estilo "Assistir"). */
export const heroPrimaryButtonClass =
  'h-12 gap-2.5 rounded-md bg-white px-7 text-base font-semibold text-black shadow-lg hover:bg-white/85 hover:text-black has-[>svg]:px-6'

/** Botões secundários do hero (translúcidos com blur). */
export const heroSecondaryButtonClass =
  'h-12 gap-2.5 rounded-md border-0 bg-white/20 px-5 text-base font-semibold text-white backdrop-blur-md hover:bg-white/30 hover:text-white has-[>svg]:px-5 disabled:opacity-60 dark:hover:bg-white/30'

interface DetailsHeroProps {
  backdropPath: string | null
  posterPath: string | null
  /** Trailer do YouTube que toca mudo no fundo, por cima da arte. */
  trailerKey?: string | null
  children: ReactNode
}

/**
 * Hero em tela cheia das páginas de detalhes: arte de fundo ocupando a
 * largura toda da viewport, vinhetas para legibilidade e conteúdo no
 * canto inferior esquerdo.
 */
export function DetailsHero({ backdropPath, posterPath, trailerKey, children }: DetailsHeroProps) {
  const art = backdropPath ?? posterPath

  return (
    <section className="relative left-1/2 -ml-[50vw] w-screen -mt-[var(--page-top)] overflow-hidden bg-black">
      {art ? (
        <img
          src={posterUrl(art, 'original')}
          alt=""
          aria-hidden
          style={{ viewTransitionName: HERO_TRANSITION }}
          className="absolute inset-0 h-full w-full object-cover object-[center_20%]"
        />
      ) : (
        <div className="absolute inset-0 bg-muted" />
      )}

      {trailerKey && <HeroTrailer trailerKey={trailerKey} />}

      {/* Vinhetas (legibilidade do texto e do header transparente) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/70 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/90 via-black/45 to-transparent md:via-black/35" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-black/90 via-black/50 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-background to-transparent md:h-24" />

      <div className="relative z-10 flex min-h-[78svh] flex-col justify-end px-4 pb-20 pt-36 text-white sm:px-[4%] md:min-h-[max(88svh,640px)] md:pb-28">
        {children}
      </div>
    </section>
  )
}
