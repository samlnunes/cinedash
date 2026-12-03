import { Link } from '@tanstack/react-router'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { useJellyfinLibrary } from '@/features/jellyfin'
import {
  useMyRequests,
  useJellyseerrSync,
  RequestCard,
  type Request,
  type RequestStatus,
} from '@/features/requests'

/** Pedidos agrupados pelo que importa para quem pediu, na ordem de interesse. */
const GROUPS: { title: string; statuses: RequestStatus[] }[] = [
  { title: 'Baixando agora', statuses: ['downloading'] },
  { title: 'A caminho', statuses: ['pending', 'approved'] },
  { title: 'Disponíveis no servidor', statuses: ['done'] },
  { title: 'Recusados', statuses: ['rejected'] },
]

export function RequestsDashboard() {
  useJellyseerrSync()
  const { data: rawRequests, isLoading } = useMyRequests()
  const { data: library } = useJellyfinLibrary()

  // O status salvo no pedido pode ficar para trás (ex.: o filme já entrou no
  // Jellyfin mas o pedido segue "baixando"). Quem manda é o servidor.
  const myRequests = rawRequests?.map((r) =>
    r.media_type !== 'tv' && r.status !== 'done' && library?.movies[String(r.tmdb_id)]
      ? { ...r, status: 'done' as const, download_progress_pct: null, download_eta: null }
      : r,
  )

  return (
    <div className="space-y-12">
      <PageHeader title="Pedidos" subtitle="Acompanhe os filmes e séries que você pediu." />

      {isLoading && <Skeleton />}

      {myRequests && myRequests.length === 0 && (
        <div className="space-y-4 py-16">
          <p className="text-lg text-muted-foreground">Você ainda não pediu nada.</p>
          <Button asChild variant="outline">
            <Link to="/explore">Explorar títulos</Link>
          </Button>
        </div>
      )}

      {myRequests &&
        GROUPS.map((g) => (
          <Group
            key={g.title}
            title={g.title}
            requests={myRequests.filter((r) => g.statuses.includes(r.status))}
          />
        ))}
    </div>
  )
}

function Group({ title, requests }: { title: string; requests: Request[] }) {
  if (requests.length === 0) return null
  return (
    <section className="max-w-4xl">
      <h2 className="flex items-baseline gap-2 border-b pb-3 text-xl font-semibold tracking-tight md:text-2xl">
        {title}
        <span className="text-base font-normal text-muted-foreground tabular-nums">{requests.length}</span>
      </h2>
      <ul className="divide-y">
        {requests.map((r) => (
          <RequestCard key={r.id} request={r} />
        ))}
      </ul>
    </section>
  )
}

function Skeleton() {
  return (
    <div className="max-w-4xl space-y-4">
      <div className="h-7 w-48 animate-pulse rounded bg-muted" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex gap-5 py-2">
          <div className="aspect-[2/3] w-16 animate-pulse rounded-md bg-muted" />
          <div className="flex-1 space-y-2 py-3">
            <div className="h-5 w-1/2 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}
