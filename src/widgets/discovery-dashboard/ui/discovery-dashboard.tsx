import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertCircle,
  SearchX,
  BookmarkPlus,
  BookmarkMinus,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import { MovieCard, MovieCardSkeleton, type Movie } from "@/entities/movie";
import {
  DiscoveryTabs,
  DiscoveryFilters,
  useDiscoveryQuery,
} from "@/features/movie-discovery";
import { useIsInWatchlist, useToggleWatchlist } from "@/features/watchlist";
import { useJellyfinRecent } from "@/features/jellyfin";
import { useRecommendations } from "@/features/recommendations";
import { RequestButton } from "@/features/requests";
import { CreatePostModal } from "@/features/feed";
import { posterUrl } from "@/shared/api/tmdb/client";
import { HeroBillboard } from "./hero-billboard";

const SKELETON_COUNT = 12;

export function DiscoveryDashboard() {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useDiscoveryQuery();
  const { data: recentMovies } = useJellyfinRecent();
  const { data: recommendations } = useRecommendations();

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
      { rootMargin: "600px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const allResults = data?.pages.flatMap((p) => p.results) ?? [];
  const filteredResults = allResults.filter(
    (m: any) => m.media_type !== "person",
  );

  return (
    <div className="space-y-6">
      {recentMovies.length > 0 && <HeroBillboard movies={recentMovies} />}

      {recommendations && recommendations.length > 0 && (
        <RecommendationsRow movies={recommendations} />
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Dashboard de Descoberta
          </h1>
          <p className="text-muted-foreground">
            Explore filmes em alta e populares.
          </p>
        </div>
        <DiscoveryTabs />
      </div>

      <DiscoveryFilters />

      {isLoading && <MovieGrid skeleton />}

      {isError && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <AlertCircle className="size-10 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {error?.message ?? "Erro ao carregar filmes."}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            Tentar novamente
          </Button>
        </div>
      )}

      {!isLoading && filteredResults.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <SearchX className="size-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Nenhum filme encontrado. Tente ajustar seus filtros.
          </p>
        </div>
      )}

      {filteredResults.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredResults.map((movie) => (
              <MovieCard
                key={`${(movie as any).media_type ?? "movie"}-${movie.id}`}
                movie={movie}
                posterOverlay={<SharePostButton movie={movie} />}
                actions={
                  <div className="flex flex-col gap-1">
                    <WatchlistToggle movie={movie} />
                    <RequestButton movie={movie} />
                  </div>
                }
              />
            ))}
          </div>

          <div ref={loadMoreRef} className="h-10" />
          {isFetchingNextPage && <MovieGrid skeleton />}
        </>
      )}
    </div>
  );
}

function WatchlistToggle({ movie }: { movie: Movie }) {
  const { toggle, isPending } = useToggleWatchlist();
  const inList = useIsInWatchlist(movie.id);

  return (
    <Button
      variant={inList ? "outline" : "secondary"}
      size="xs"
      className="w-full"
      onClick={() => toggle(movie)}
      disabled={isPending}
    >
      {inList ? (
        <>
          <BookmarkMinus className="size-3" />
          Remover da minha lista
        </>
      ) : (
        <>
          <BookmarkPlus className="size-3" />
          Adicionar à minha lista
        </>
      )}
    </Button>
  );
}

function SharePostButton({ movie }: { movie: Movie }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="secondary"
        size="icon"
        className="size-8 rounded-full bg-black/60 hover:bg-black/80 text-white"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
      >
        <MessageSquare className="size-3.5" />
      </Button>
      <CreatePostModal movie={movie} open={open} onOpenChange={setOpen} />
    </>
  );
}

function ScrollRow({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 0);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1);
  }, []);

  useEffect(() => {
    checkScroll();
    const el = ref.current;
    if (!el) return;
    el.addEventListener("scroll", checkScroll, { passive: true });
    const ro = new ResizeObserver(checkScroll);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", checkScroll);
      ro.disconnect();
    };
  }, [checkScroll]);

  const scroll = (dir: "left" | "right") => {
    ref.current?.scrollBy({
      left: dir === "left" ? -400 : 400,
      behavior: "smooth",
    });
  };

  return (
    <div className="group/scroll relative">
      {canScrollLeft && (
        <button
          onClick={() => scroll("left")}
          className="absolute left-0 top-0 bottom-8 z-10 flex w-10 items-center justify-center bg-gradient-to-r from-background to-transparent opacity-0 transition-opacity group-hover/scroll:opacity-100"
        >
          <ChevronLeft className="size-5" />
        </button>
      )}
      <div ref={ref} className="flex gap-3 overflow-x-auto pb-2 scrollbar-none">
        {children}
      </div>
      {canScrollRight && (
        <button
          onClick={() => scroll("right")}
          className="absolute right-0 top-0 bottom-8 z-10 flex w-10 items-center justify-center bg-gradient-to-l from-background to-transparent opacity-0 transition-opacity group-hover/scroll:opacity-100"
        >
          <ChevronRight className="size-5" />
        </button>
      )}
    </div>
  );
}

function RecommendationsRow({
  movies,
}: {
  movies: Array<Movie & { basedOn: string }>;
}) {
  const groups = new Map<string, Movie[]>();
  for (const m of movies) {
    const list = groups.get(m.basedOn) ?? [];
    list.push(m);
    groups.set(m.basedOn, list);
  }

  return (
    <div className="space-y-4">
      {Array.from(groups.entries()).map(([basedOn, items]) => (
        <div key={basedOn} className="space-y-2">
          <p className="text-sm font-medium text-muted-foreground">
            Porque você adicionou{" "}
            <span className="text-foreground font-semibold">{basedOn}</span>
          </p>
          <ScrollRow>
            {items.map((movie) => (
              <Link
                key={movie.id}
                to="/movie/$movieId"
                params={{ movieId: String(movie.id) }}
                className="group shrink-0 w-24 sm:w-32"
              >
                <img
                  src={posterUrl(movie.poster_path, "w185")}
                  alt={movie.title}
                  className="h-36 w-24 sm:h-48 sm:w-32 rounded-lg object-cover bg-muted transition-opacity group-hover:opacity-80"
                />
                <p className="mt-1.5 text-sm font-medium truncate">
                  {movie.title}
                </p>
              </Link>
            ))}
          </ScrollRow>
        </div>
      ))}
    </div>
  );
}

function MovieGrid({ skeleton }: { skeleton: boolean }) {
  if (!skeleton) return null;

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {Array.from({ length: SKELETON_COUNT }, (_, i) => (
        <MovieCardSkeleton key={i} />
      ))}
    </div>
  );
}
