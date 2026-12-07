import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  SearchX,
  BookmarkPlus,
  BookmarkMinus,
  MessageSquare,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import { PageHeader } from "@/shared/ui/page-header";
import {
  MovieCard,
  MovieCardSkeleton,
  discoverMovies,
  getPopularMovies,
  getPopularTv,
  getTopRatedMovies,
  getTrendingAll,
  getTrendingMovies,
  getTrendingTv,
  getUpcomingMovies,
  getNowPlayingMovies,
  type Movie,
} from "@/entities/movie";
import {
  DiscoveryTabs,
  DiscoveryFilters,
  useDiscoveryQuery,
} from "@/features/movie-discovery";
import { useIsInWatchlist, useToggleWatchlist } from "@/features/watchlist";
import { useJellyfinRecent, type RecentJellyfinMovie } from "@/features/jellyfin";
import { useRecommendations } from "@/features/recommendations";
import { RequestButton } from "@/features/requests";
import { CreatePostModal } from "@/features/feed";
import { HeroBillboard } from "./hero-billboard";
import { ContinueRow } from "./continue-row";
import { YearReviewBanner } from "@/widgets/year-review";
import {
  QueryRow,
  StaticRow,
  fromMovie,
  fromNowPlaying,
  fromTrending,
  fromTv,
} from "./title-rows";
import { t } from "@/shared/i18n";
import { OnServerBadge, useLibrary } from "@/features/library";

/** Fileiras por gênero (IDs de gênero de filme da TMDB). */
const GENRE_ROWS = [
  { id: 28, title: t("Ação e aventura") },
  { id: 35, title: t("Comédias") },
  { id: 27, title: t("Terror") },
  { id: 878, title: t("Ficção científica") },
  { id: 16, title: t("Animação") },
  { id: 18, title: t("Dramas") },
  { id: 10749, title: t("Romances") },
  { id: 53, title: t("Suspense") },
  { id: 99, title: t("Documentários") },
];

const SKELETON_COUNT = 12;

export function DiscoveryDashboard() {
  const { data: jellyfinRecent } = useJellyfinRecent();
  const { data: library } = useLibrary();
  // Banner: filmes mais recentes do acervo, pela data real de chegada (library_items);
  // a lista do Jellyfin fica de reserva enquanto o acervo carrega.
  const recentMovies = useMemo<RecentJellyfinMovie[]>(() => {
    const movies = (library ?? []).filter((i) => i.media_type === "movie" && i.tmdb_id != null);
    if (!movies.length) return jellyfinRecent;
    return movies.slice(0, 12).map((i) => ({
      jellyfin_id: i.jellyfin_id,
      tmdb_id: String(i.tmdb_id),
      title: i.title,
      year: i.year,
      rating: i.rating,
      added_at: i.added_at,
    }));
  }, [library, jellyfinRecent]);
  const { data: recommendations } = useRecommendations();

  return (
    <div className="space-y-6">
      {recentMovies.length > 0 && <HeroBillboard movies={recentMovies} />}

      {/* Fileiras no estilo Netflix */}
      <div className="relative z-10 space-y-8 md:space-y-10">
        <YearReviewBanner />

        <ContinueRow />

        <QueryRow
          title={t("Top 10 filmes de hoje")}
          variant="top10"
          queryKey={["trending-movies"]}
          queryFn={() => getTrendingMovies()}
          map={fromMovie}
        />

        <QueryRow
          title={t("O que assistir nos cinemas")}
          queryKey={["now-playing-br"]}
          queryFn={() => getNowPlayingMovies()}
          map={fromNowPlaying}
        />

        {recommendations && recommendations.length > 0 && (
          <RecommendationsRow movies={recommendations} />
        )}

        <QueryRow
          title={t("Em alta hoje")}
          queryKey={["trending-all"]}
          queryFn={() => getTrendingAll()}
          map={fromTrending}
        />
        <QueryRow
          title={t("Séries em alta")}
          queryKey={["trending-tv"]}
          queryFn={() => getTrendingTv()}
          map={fromTv}
        />
        <QueryRow
          title={t("Filmes populares")}
          queryKey={["popular-movies"]}
          queryFn={() => getPopularMovies()}
          map={fromMovie}
        />
        <QueryRow
          title={t("Aclamados pela crítica")}
          queryKey={["top-rated"]}
          queryFn={() => getTopRatedMovies()}
          map={fromMovie}
        />
        {GENRE_ROWS.slice(0, 4).map((g) => (
          <QueryRow
            key={g.id}
            title={g.title}
            queryKey={["genre", g.id]}
            queryFn={() => discoverMovies({ genreId: g.id })}
            map={fromMovie}
          />
        ))}
        <QueryRow
          title={t("Séries populares")}
          queryKey={["popular-tv"]}
          queryFn={() => getPopularTv()}
          map={fromTv}
        />
        {GENRE_ROWS.slice(4).map((g) => (
          <QueryRow
            key={g.id}
            title={g.title}
            queryKey={["genre", g.id]}
            queryFn={() => discoverMovies({ genreId: g.id })}
            map={fromMovie}
          />
        ))}
        <QueryRow
          title={t("Em breve nos cinemas")}
          queryKey={["upcoming"]}
          queryFn={() => getUpcomingMovies()}
          map={fromMovie}
        />
      </div>

    </div>
  );
}

export function ExploreDashboard() {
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
    <div className="space-y-8">
      <PageHeader
        title={t("Explorar")}
        subtitle={t("Filtre por gênero, ano e nota.")}
        actions={<DiscoveryTabs />}
      />

      <DiscoveryFilters />

      {isLoading && <MovieGrid skeleton />}

      {isError && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <AlertCircle className="size-10 text-destructive" />
          <p className="text-sm text-muted-foreground">
            {error?.message ?? t("Erro ao carregar filmes.")}
          </p>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            {t("Tentar novamente")}
          </Button>
        </div>
      )}

      {!isLoading && filteredResults.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <SearchX className="size-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            {t("Nenhum filme encontrado. Tente ajustar seus filtros.")}
          </p>
        </div>
      )}

      {filteredResults.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
            {filteredResults.map((movie) => (
              <MovieCard
                key={`${(movie as any).media_type ?? "movie"}-${movie.id}`}
                movie={movie}
                posterOverlay={<SharePostButton movie={movie} />}
                badge={<OnServerBadge tmdbId={movie.id} kind={(movie as any).media_type === "tv" ? "tv" : "movie"} />}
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
          {t("Remover da minha lista")}
        </>
      ) : (
        <>
          <BookmarkPlus className="size-3" />
          {t("Adicionar à minha lista")}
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
    <>
      {Array.from(groups.entries()).map(([basedOn, items]) => (
        <StaticRow
          key={basedOn}
          title={
            <>
              <span className="font-normal text-muted-foreground">
                {t("Porque você adicionou")}{" "}
              </span>
              {basedOn}
            </>
          }
          items={items.map(fromMovie)}
        />
      ))}
    </>
  );
}

function MovieGrid({ skeleton }: { skeleton: boolean }) {
  if (!skeleton) return null;

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7">
      {Array.from({ length: SKELETON_COUNT }, (_, i) => (
        <MovieCardSkeleton key={i} />
      ))}
    </div>
  );
}
