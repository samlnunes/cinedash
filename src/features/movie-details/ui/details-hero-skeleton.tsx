/** Esqueleto da página de detalhes (hero em tela cheia + elenco). */
export function DetailsHeroSkeleton() {
  return (
    <div>
      <div style={{ viewTransitionName: "hero-media" }} className="relative left-1/2 -ml-[50vw] w-screen -mt-[var(--page-top)] h-[75svh] min-h-[480px] animate-pulse bg-muted md:h-[88svh] md:min-h-[600px]">
        <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-background to-transparent" />
        <div className="absolute inset-x-0 bottom-24 px-4 sm:px-[4%]">
          <div className="max-w-2xl space-y-4">
            <div className="h-20 w-3/4 rounded-lg bg-foreground/10 md:h-28" />
            <div className="h-5 w-1/2 rounded bg-foreground/10" />
            <div className="space-y-2">
              <div className="h-4 w-full rounded bg-foreground/10" />
              <div className="h-4 w-full rounded bg-foreground/10" />
              <div className="h-4 w-2/3 rounded bg-foreground/10" />
            </div>
            <div className="flex gap-3 pt-2">
              <div className="h-12 w-36 rounded-md bg-foreground/15" />
              <div className="h-12 w-44 rounded-md bg-foreground/10" />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-12 space-y-5">
        <div className="h-8 w-32 animate-pulse rounded bg-muted" />
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="w-32 shrink-0 space-y-2 sm:w-36 md:w-40">
              <div className="aspect-[2/3] animate-pulse rounded-lg bg-muted" />
              <div className="h-4 w-3/4 animate-pulse rounded bg-muted" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
