import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { Clapperboard, MessageSquare, Rss, Search } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import { useFeed, PostCard } from "@/features/feed";

const GRID = "grid items-start gap-6 md:grid-cols-2 2xl:grid-cols-3";

export function FeedDashboard() {
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useFeed();

  const loadMoreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && hasNextPage && !isFetchingNextPage) {
          fetchNextPage();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const posts = data?.pages.flatMap((p) => p) ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        icon={<Rss />}
        title="Feed"
        subtitle="Veja o que a comunidade está assistindo."
      />

      {/* Composer / CTA */}
      <section className="relative isolate overflow-hidden rounded-2xl border bg-card p-5 sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-r from-fuchsia-500/15 via-purple-500/10 to-transparent"
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -right-10 -top-16 -z-10 size-56 rounded-full bg-fuchsia-500/10 blur-3xl"
        />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/10">
            <Clapperboard className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-heading text-lg font-semibold sm:text-xl">
              Assistiu algo?
            </p>
            <p className="text-sm text-muted-foreground sm:text-base">
              Busque o filme e clique em{" "}
              <strong className="text-foreground">Compartilhar</strong> para
              contar o que achou.
            </p>
          </div>
          <Button size="lg" className="shrink-0" asChild>
            <Link to="/dashboard">
              <Search className="size-4" />
              Buscar filme
            </Link>
          </Button>
        </div>
      </section>

      {isLoading && (
        <div className={GRID}>
          {Array.from({ length: 3 }, (_, i) => (
            <PostSkeleton key={i} />
          ))}
        </div>
      )}

      {!isLoading && posts.length === 0 && (
        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-card/40 px-6 py-20 text-center">
          <span className="flex size-16 items-center justify-center rounded-full bg-muted">
            <MessageSquare className="size-8 text-muted-foreground" />
          </span>
          <p className="text-base text-muted-foreground">
            Nenhuma publicação ainda. Seja o primeiro!
          </p>
        </div>
      )}

      {posts.length > 0 && (
        <>
          <div className={GRID}>
            {posts.map((post) => (
              <PostCard key={post.id} post={post as any} />
            ))}
            {isFetchingNextPage && <PostSkeleton />}
          </div>
          <div ref={loadMoreRef} className="h-10" />
        </>
      )}
    </div>
  );
}

function PostSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="aspect-video animate-pulse bg-muted" />
      <div className="space-y-3 p-5">
        <div className="flex items-center gap-3">
          <div className="size-10 animate-pulse rounded-full bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-1/5 animate-pulse rounded bg-muted" />
          </div>
        </div>
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
      </div>
    </div>
  );
}
