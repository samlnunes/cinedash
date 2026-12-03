import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { Check, Compass, ListX, Share2 } from 'lucide-react'
import { Button } from '@/shared/ui/button'
import { PageHeader } from '@/shared/ui/page-header'
import { useWatchlist, WatchlistCard } from '@/features/watchlist'
import { useAuthStore } from '@/features/auth'
import { t } from '@/shared/i18n'

const GRID =
  'grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7'

export function WatchlistDashboard() {
  const { data: items, isLoading } = useWatchlist()
  const profile = useAuthStore((s) => s.profile)
  const count = items?.length ?? 0
  const [copied, setCopied] = useState(false)

  const shareUrl = profile?.share_token
    ? `${window.location.origin}/share/${profile.share_token}`
    : null

  const handleShare = async () => {
    if (!shareUrl) return
    await navigator.clipboard.writeText(shareUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="space-y-10">
      <PageHeader
        title={t('Minha lista')}
        subtitle={
          isLoading
            ? t('Carregando sua lista...')
            : count === 0
              ? t('Sua lista está vazia. Adicione filmes a partir do Dashboard de Descoberta.')
              : count === 1
                ? t('{n} título para assistir.', { n: count })
                : t('{n} títulos para assistir.', { n: count })
        }
        actions={
          count > 0 &&
          shareUrl && (
            <Button variant="outline" onClick={handleShare} aria-live="polite">
              {copied ? <Check className="size-4" /> : <Share2 className="size-4" />}
              {copied ? t('Link copiado!') : t('Compartilhar lista')}
            </Button>
          )
        }
      />

      {isLoading && (
        <div className={GRID}>
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[2/3] animate-pulse rounded-xl bg-muted" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      )}

      {!isLoading && count === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card/40 px-6 py-20 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-muted">
            <ListX className="size-8 text-muted-foreground" />
          </span>
          <div className="space-y-1">
            <p className="font-heading text-xl font-semibold">
              {t('Nenhum título por aqui ainda')}
            </p>
            <p className="text-muted-foreground">
              {t('Salve filmes e séries para assistir depois.')}
            </p>
          </div>
          <Button asChild size="lg" className="mt-2">
            <Link to="/">
              <Compass className="size-4" />
              {t('Descobrir títulos')}
            </Link>
          </Button>
        </div>
      )}

      {items && items.length > 0 && (
        <div className={GRID}>
          {items.map((item) => (
            <WatchlistCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  )
}
