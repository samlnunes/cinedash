export function MovieCardSkeleton() {
  return (
    <div className="space-y-3">
      <div className="aspect-[2/3] animate-pulse rounded-xl bg-muted" />
      <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
      <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
    </div>
  )
}
