import { t } from '@/shared/i18n'
import { Link } from '@tanstack/react-router'
import { Check, Loader2, Plus } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import type { Movie } from '@/entities/movie'
import { useCreateRequest, useHasRequested } from '../hooks/use-requests'
import type { RequestStatus } from '../types/request.types'

export type RequestableMedia = Movie & { media_type?: string; name?: string; first_air_date?: string }

/** Como o pedido aparece no botão depois de feito. */
const STATUS_TEXT: Record<RequestStatus, string> = {
  pending: t('Pedido enviado'),
  approved: t('A caminho'),
  downloading: t('Baixando'),
  done: t('Chegando ao servidor'),
  rejected: t('Pedido recusado'),
}

interface RequestActionProps {
  media: RequestableMedia
  mediaType: 'movie' | 'tv'
  /** Classes do botão principal (pedir) e do secundário (status). */
  primaryClassName?: string
  secondaryClassName?: string
  size?: 'default' | 'xs'
}

/**
 * Pedir com um clique: sem modal. Depois do pedido, o botão vira o status
 * e leva para "Pedidos".
 */
export function RequestAction({
  media,
  mediaType,
  primaryClassName,
  secondaryClassName,
  size = 'default',
}: RequestActionProps) {
  const createRequest = useCreateRequest()
  const { data: existing } = useHasRequested(media.id, mediaType)
  const icon = size === 'xs' ? 'size-3' : 'size-5'

  if (existing) {
    const status = existing.status as RequestStatus
    return (
      <Button variant="ghost" size={size} className={secondaryClassName} asChild>
        <Link to="/requests" title={t('Ver meus pedidos')}>
          <Check className={icon} />
          {STATUS_TEXT[status] ?? t('Pedido feito')}
        </Link>
      </Button>
    )
  }

  const isTv = mediaType === 'tv'
  const title = isTv ? (media.name ?? media.title) : media.title
  const date = isTv ? (media.first_air_date ?? media.release_date) : media.release_date

  const request = () =>
    createRequest.mutate({
      tmdb_id: media.id,
      media_type: mediaType,
      title,
      poster_path: media.poster_path,
      year: date?.slice(0, 4) ?? null,
      vote_average: media.vote_average,
      note: null,
    })

  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button
        size={size}
        variant={size === 'xs' ? 'secondary' : 'default'}
        className={primaryClassName}
        onClick={request}
        disabled={createRequest.isPending || createRequest.isSuccess}
      >
        {createRequest.isPending ? (
          <Loader2 className={`${icon} animate-spin`} />
        ) : (
          <Plus className={icon} />
        )}
        {createRequest.isPending ? t('Pedindo…') : isTv ? t('Pedir série') : t('Pedir filme')}
      </Button>
      {createRequest.isError && (
        <p className="text-xs text-red-400">{t('Não deu para pedir agora. Tente de novo.')}</p>
      )}
    </div>
  )
}
