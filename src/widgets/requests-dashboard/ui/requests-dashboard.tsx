import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Compass, Inbox } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { cn } from '@/shared/lib/cn'
import {
  useMyRequests,
  useJellyseerrSync,
  RequestCard,
  REQUEST_STATUS_LABELS,
  type Request,
  type RequestStatus,
} from '@/features/requests'

type StatusFilter = RequestStatus | 'all'

// Mesmas opções do antigo select: "Todos" + todos os status exceto "pending".
const FILTER_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  ...(Object.entries(REQUEST_STATUS_LABELS) as [RequestStatus, string][])
    .filter(([key]) => key !== 'pending')
    .map(([value, label]) => ({ value, label })),
]

export function RequestsDashboard() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  useJellyseerrSync()
  const { data: myRequests, isLoading: myLoading } = useMyRequests()

  const filtered =
    statusFilter === 'all'
      ? myRequests
      : myRequests?.filter((r) => r.status === statusFilter)

  return (
    <div className="space-y-8">
      <PageHeader
        icon={<Inbox />}
        title="Pedidos"
        subtitle="Acompanhe o status dos filmes que você pediu."
      />

      <StatusTabs
        value={statusFilter}
        onChange={setStatusFilter}
        requests={myRequests}
      />

      {myLoading && <SkeletonGrid />}

      {filtered && filtered.length === 0 && (
        <Empty
          isFiltered={statusFilter !== 'all'}
          message={
            statusFilter === 'all'
              ? 'Você ainda não fez nenhum pedido.'
              : 'Nenhum pedido com este status.'
          }
        />
      )}

      {filtered && filtered.length > 0 && (
        <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((request) => (
            <RequestCard key={request.id} request={request} />
          ))}
        </div>
      )}
    </div>
  )
}

function StatusTabs({
  value,
  onChange,
  requests,
}: {
  value: StatusFilter
  onChange: (value: StatusFilter) => void
  requests: Request[] | undefined
}) {
  const countFor = (status: StatusFilter) =>
    status === 'all'
      ? requests?.length
      : requests?.filter((r) => r.status === status).length

  return (
    <div
      role="group"
      aria-label="Filtrar pedidos por status"
      className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0"
    >
      <div className="inline-flex gap-1 rounded-full border bg-card/60 p-1 backdrop-blur">
        {FILTER_OPTIONS.map((opt) => {
          const active = value === opt.value
          const count = countFor(opt.value)
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                active
                  ? 'bg-foreground text-background shadow'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              {opt.label}
              {count != null && (
                <span
                  className={cn(
                    'min-w-5 rounded-full px-1.5 text-center text-xs tabular-nums',
                    active ? 'bg-background/15' : 'bg-muted',
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Empty({ message, isFiltered }: { message: string; isFiltered: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card/40 px-6 py-20 text-center">
      <span className="flex size-16 items-center justify-center rounded-full bg-muted">
        <Inbox className="size-8 text-muted-foreground" />
      </span>
      <p className="text-base text-muted-foreground">{message}</p>
      {!isFiltered && (
        <Button asChild size="lg" className="mt-2">
          <Link to="/dashboard">
            <Compass className="size-4" />
            Descobrir títulos
          </Link>
        </Button>
      )}
    </div>
  )
}

function SkeletonGrid() {
  return (
    <div className="grid gap-5 lg:grid-cols-2 2xl:grid-cols-3">
      {Array.from({ length: 3 }, (_, i) => (
        <div key={i} className="flex gap-4 rounded-2xl border bg-card p-4">
          <div className="aspect-[2/3] w-28 shrink-0 animate-pulse rounded-xl bg-muted sm:w-32" />
          <div className="flex-1 space-y-3 py-1">
            <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
            <div className="h-6 w-3/4 animate-pulse rounded bg-muted" />
            <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      ))}
    </div>
  )
}
