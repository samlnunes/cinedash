import { useEffect, useRef, useState } from "react";
import { MessageSquare, Search } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import { useAuthStore } from "@/features/auth";
import { useFeed, PostCard, MonthlyLeaders, type FeedFilter } from "@/features/feed";
import { t } from "@/shared/i18n";

export function FeedDashboard() {
  const [filter, setFilter] = useState<FeedFilter>("all");
  const { data, isLoading, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useFeed(filter);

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
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const avatarUrl = profile?.avatar_url ?? null;
  const initials = (profile?.display_name ?? user?.email ?? "?")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="space-y-8">
      <div className="mx-auto w-full max-w-2xl">
        {/* Composer: abre a busca para escolher o filme e compartilhar */}
        <button
          type="button"
          onClick={openSearch}
          className="group flex w-full items-center gap-3 rounded-2xl border bg-card px-4 py-3.5 text-left transition-colors hover:border-white/20 sm:gap-4 sm:px-5"
        >
          <Avatar className="size-11 shrink-0 ring-2 ring-border">
            <AvatarImage src={avatarUrl ?? undefined} />
            <AvatarFallback>{initials}</AvatarFallback>
          </Avatar>
          <span className="flex-1 text-base text-muted-foreground transition-colors group-hover:text-foreground/80">
            {t("O que você assistiu hoje?")}
          </span>
          <span className="hidden items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-black sm:inline-flex">
            <Search className="size-4" />
            {t("Buscar filme")}
          </span>
        </button>

        <MonthlyLeaders />

        <div role="tablist" className="mt-8 flex gap-1 rounded-full border bg-card/60 p-1">
          {(
            [
              ["all", t("Tudo")],
              ["reviews", t("Opiniões")],
              ["activity", t("Atividade")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={filter === key}
              onClick={() => setFilter(key)}
              className={`flex-1 rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                filter === key ? "bg-white text-black" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-4 space-y-4">
          {isLoading &&
            Array.from({ length: 3 }, (_, i) => <PostSkeleton key={i} />)}

          {!isLoading && posts.length === 0 && (
            <div className="flex flex-col items-center gap-4 rounded-3xl border bg-card/60 px-6 py-20 text-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-muted">
                <MessageSquare className="size-8 text-muted-foreground" />
              </span>
              <p className="text-base text-muted-foreground">
                {filter === "all" ? t("Nenhuma publicação ainda. Seja o primeiro!") : t("Nada por aqui ainda.")}
              </p>
            </div>
          )}

          {posts.map((post) => (
            <PostCard key={post.id} post={post as any} />
          ))}
          {isFetchingNextPage && <PostSkeleton />}
        </div>
        {posts.length > 0 && <div ref={loadMoreRef} className="h-10" />}
        {posts.length > 0 && !hasNextPage && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t("Você chegou ao fim do feed.")}
          </p>
        )}
      </div>
    </div>
  );
}

/** A busca global escuta Ctrl/⌘+K; o composer reaproveita o mesmo atalho. */
function openSearch() {
  document.dispatchEvent(
    new KeyboardEvent("keydown", { key: "k", ctrlKey: true, bubbles: true }),
  );
}

function PostSkeleton() {
  return (
    <div className="flex gap-4 rounded-3xl border bg-card/60 px-6 py-5">
      <div className="size-11 shrink-0 animate-pulse rounded-full bg-muted" />
      <div className="flex-1 space-y-3">
        <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
        <div className="h-4 w-full animate-pulse rounded bg-muted" />
        <div className="aspect-[16/8] animate-pulse rounded-xl bg-muted" />
      </div>
    </div>
  );
}
