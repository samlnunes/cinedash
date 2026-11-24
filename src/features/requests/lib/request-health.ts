import type { Request } from '../types/request.types'

/** Dias sem progresso para um pedido ser considerado "travado". */
const STUCK_THRESHOLD_DAYS = 3

/**
 * Deriva, só para a UI, se um pedido parece travado: está `approved`/`downloading`
 * há vários dias mas sem nenhum progresso de download registrado. A detecção
 * autoritativa (fila do Radarr vazia, sem release) é feita no worker server-side,
 * que também avisa o admin — aqui é apenas um sinal visual para o usuário.
 */
export function isRequestStuck(
  request: Pick<Request, 'status' | 'created_at' | 'download_progress_pct'>,
): boolean {
  if (request.status !== 'approved' && request.status !== 'downloading') return false
  if (request.download_progress_pct != null && request.download_progress_pct > 0) return false
  const ageMs = Date.now() - new Date(request.created_at).getTime()
  return ageMs > STUCK_THRESHOLD_DAYS * 24 * 60 * 60 * 1000
}
