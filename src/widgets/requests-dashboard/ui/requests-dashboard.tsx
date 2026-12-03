import { t } from '@/shared/i18n'
import { Link } from '@tanstack/react-router'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import {
  useMyRequests,
  useJellyseerrSync,
  useLibraryAwareRequests,
  RequestGroups,
} from '@/features/requests'

export function RequestsDashboard() {
  useJellyseerrSync()
  const { data: rawRequests, isLoading } = useMyRequests()
  const myRequests = useLibraryAwareRequests(rawRequests)

  return (
    <div className="space-y-8">
      <PageHeader title={t('Pedidos')} subtitle={t('Acompanhe os filmes e séries que você pediu.')} />

      {isLoading && <Skeleton />}

      {myRequests && myRequests.length === 0 && (
        <div className="space-y-4 py-16">
          <p className="text-lg text-muted-foreground">{t('Você ainda não pediu nada.')}</p>
          <Button asChild variant="outline">
            <Link to="/explore">{t('Explorar títulos')}</Link>
          </Button>
        </div>
      )}

      {myRequests && myRequests.length > 0 && <RequestGroups requests={myRequests} />}
    </div>
  )
}

function Skeleton() {
  return (
    <div className="grid gap-x-12 gap-y-4 lg:grid-cols-2">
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
