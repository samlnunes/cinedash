import { useState } from 'react'
import { Button } from '@/shared/ui/button'
import { Textarea } from '@/shared/ui/textarea'
import { Label } from '@/shared/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { posterUrl } from '@/shared/api/tmdb/client'
import type { Movie } from '@/entities/movie'
import { useCreateRequest } from '../hooks/use-requests'

type RequestableMedia = Movie & { media_type?: string; name?: string; first_air_date?: string }

interface RequestModalProps {
  movie: RequestableMedia | null
  /** Tipo explícito; se omitido, usa `movie.media_type` (TMDB multi) e cai em 'movie'. */
  mediaType?: 'movie' | 'tv'
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function RequestModal({ movie, mediaType, open, onOpenChange }: RequestModalProps) {
  const [note, setNote] = useState('')
  const createRequest = useCreateRequest()

  if (!movie) return null

  const type: 'movie' | 'tv' = mediaType ?? (movie.media_type === 'tv' ? 'tv' : 'movie')
  const isTv = type === 'tv'
  const title = isTv ? (movie.name ?? movie.title) : movie.title
  const date = isTv ? (movie.first_air_date ?? movie.release_date) : movie.release_date

  const handleSubmit = async () => {
    await createRequest.mutateAsync({
      tmdb_id: movie.id,
      media_type: type,
      title,
      poster_path: movie.poster_path,
      year: date?.slice(0, 4) ?? null,
      vote_average: movie.vote_average,
      note: note.trim() || null,
    })

    setNote('')
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onOpenAutoFocus={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>{isTv ? 'Pedir série' : 'Pedir filme'}</DialogTitle>
          <DialogDescription>
            {isTv ? 'Solicite a adição desta série (todas as temporadas) ao servidor.' : 'Solicite a adição deste filme ao servidor.'}
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-4">
          <img
            src={posterUrl(movie.poster_path, 'w185')}
            alt={title}
            className="h-36 w-24 rounded object-cover"
          />
          <div className="flex flex-col gap-1">
            <p className="font-medium">{title}</p>
            {date && (
              <p className="text-sm text-muted-foreground">
                {date.slice(0, 4)}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {movie.vote_average.toFixed(1)} / 10
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="request-note">Observação (opcional)</Label>
          <Textarea
            id="request-note"
            placeholder="Ex: Preferência por áudio em PT-BR"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
          />
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={createRequest.isPending}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={createRequest.isPending}
          >
            {createRequest.isPending ? 'Enviando...' : 'Enviar pedido'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
