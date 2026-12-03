import { t } from '@/shared/i18n'
import { Play } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { useJellyfinAvailability } from '@/features/jellyfin'
import { RequestAction, type RequestableMedia } from './request-action'

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL

interface RequestButtonProps {
  movie: RequestableMedia
}

/** Botão compacto dos cards: assistir (se já está no servidor) ou pedir com um clique. */
export function RequestButton({ movie }: RequestButtonProps) {
  const mediaType = movie.media_type === 'tv' ? 'tv' : 'movie'
  const { data: jellyfin } = useJellyfinAvailability(movie.id, mediaType)

  if (jellyfin?.available && jellyfin.jellyfin_id) {
    return (
      <Button variant="outline" size="xs" className="w-full" asChild>
        <a href={`${JELLYFIN_URL}/web/index.html#!/details?id=${jellyfin.jellyfin_id}`} target="_blank" rel="noopener noreferrer">
          <Play className="size-3 fill-current" />
          {t('Assistir')}
        </a>
      </Button>
    )
  }

  return (
    <div className="w-full [&>div]:w-full">
      <RequestAction
        media={movie}
        mediaType={mediaType}
        size="xs"
        primaryClassName="w-full"
        secondaryClassName="w-full border border-border text-muted-foreground"
      />
    </div>
  )
}
