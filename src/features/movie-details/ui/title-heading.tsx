import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { tmdbFetch } from '@/shared/api/tmdb/client'
import { cn } from '@/shared/lib/cn'

const IMAGE_BASE = import.meta.env.VITE_TMDB_IMAGE_BASE

interface TmdbLogo {
  file_path: string
  aspect_ratio: number
  iso_639_1: string | null
}

function pickLogo(logos: TmdbLogo[]): TmdbLogo | null {
  return (
    logos.find((l) => l.iso_639_1 === 'pt') ??
    logos.find((l) => l.iso_639_1 === 'en') ??
    logos[0] ??
    null
  )
}

/** Logo do título no TMDB (prefere PT, depois EN, depois qualquer uma). */
export function useTitleLogo(mediaType: 'movie' | 'tv', tmdbId: number) {
  return useQuery({
    queryKey: [mediaType, 'logo', tmdbId],
    queryFn: async () => {
      const data = await tmdbFetch<{ logos?: TmdbLogo[] }>(
        `/${mediaType}/${tmdbId}/images`,
        { include_image_language: 'pt,en,null' },
      )
      return pickLogo(data.logos ?? [])
    },
    staleTime: 1000 * 60 * 60,
  })
}

interface TitleHeadingProps {
  mediaType: 'movie' | 'tv'
  tmdbId: number
  title: string
  className?: string
}

/**
 * Título da página de detalhes: usa a logo oficial quando existe,
 * senão o nome em texto grande. Enquanto carrega, reserva o espaço.
 */
export function TitleHeading({
  mediaType,
  tmdbId,
  title,
  className,
}: TitleHeadingProps) {
  const { data: logo, isLoading } = useTitleLogo(mediaType, tmdbId)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const maxW = 'min(82vw, 36rem)'
  const maxH = 'clamp(5.5rem, 13vw, 11rem)'

  if (isLoading) {
    return (
      <h1 className={cn('flex items-end', className)} style={{ height: maxH }}>
        <span className="sr-only">{title}</span>
      </h1>
    )
  }

  if (logo && !failed) {
    const ar = logo.aspect_ratio || 3
    return (
      <h1 className={cn('flex items-end', className)} style={{ height: maxH }}>
        <img
          src={`${IMAGE_BASE}/w500${logo.file_path}`}
          srcSet={`${IMAGE_BASE}/w500${logo.file_path} 500w, ${IMAGE_BASE}/original${logo.file_path} 1500w`}
          sizes="(min-width: 768px) 36rem, 82vw"
          alt={title}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={{
            width: `min(${maxW}, calc(${maxH} * ${ar}))`,
            aspectRatio: ar,
          }}
          className={cn(
            'max-h-full object-contain object-left-bottom drop-shadow-[0_2px_16px_rgba(0,0,0,0.65)] transition-opacity duration-500',
            loaded ? 'opacity-100' : 'opacity-0',
          )}
        />
      </h1>
    )
  }

  return (
    <h1
      className={cn(
        'font-heading text-4xl font-bold leading-[1.05] tracking-tight text-white drop-shadow-lg line-clamp-3 sm:text-5xl md:text-6xl lg:text-7xl',
        className,
      )}
    >
      {title}
    </h1>
  )
}
