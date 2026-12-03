import { useQuery } from "@tanstack/react-query";
import { AgeRating } from "@/shared/ui/age-rating";
import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Clapperboard,
  MessageSquare,
  Star,
  Tv,
  Play,
  Plus,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/shared/ui/button";
import {
  getTvDetails,
  getTvCredits,
  getTvVideos,
  getTvWatchProviders,
} from "@/entities/movie/api/movie.api";
import {
  MovieCastList,
  TrailerModal,
  MovieWatchProviders,
  TitleHeading,
  ExpandableOverview,
  DetailsHero,
  DetailsHeroSkeleton,
  heroPrimaryButtonClass,
  heroSecondaryButtonClass,
} from "@/features/movie-details";
import { useIsInWatchlist, useToggleWatchlist } from "@/features/watchlist";
import {
  useHasRequested,
  RequestModal,
  REQUEST_STATUS_LABELS,
} from "@/features/requests";
import { JellyfinBadge, useJellyfinAvailability } from "@/features/jellyfin";
import { StarRating } from "@/features/ratings";
import { CreatePostModal } from "@/features/feed";
import { selectTrailer } from "@/entities/movie";

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL;

interface TvDetailsViewProps {
  tvId: number;
}

export function TvDetailsView({ tvId }: TvDetailsViewProps) {
  const {
    data: detail,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["tv", "detail", tvId],
    queryFn: () => getTvDetails(tvId),
    staleTime: 1000 * 60 * 10,
  });
  const { data: credits } = useQuery({
    queryKey: ["tv", "credits", tvId],
    queryFn: () => getTvCredits(tvId),
    staleTime: 1000 * 60 * 30,
  });
  const { data: videos } = useQuery({
    queryKey: ["tv", "videos", tvId],
    queryFn: () => getTvVideos(tvId),
    staleTime: 1000 * 60 * 30,
  });
  const { data: watchProvidersData } = useQuery({
    queryKey: ["tv", "watchProviders", tvId],
    queryFn: () => getTvWatchProviders(tvId),
    staleTime: 1000 * 60 * 60,
  });
  const watchProviders = watchProvidersData?.results?.BR ?? null;
  const { toggle, isPending: watchlistPending } = useToggleWatchlist();
  const inList = useIsInWatchlist(tvId);
  const { data: existing } = useHasRequested(tvId, "tv");
  const { data: jellyfin } = useJellyfinAvailability(tvId);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  const trailer = videos ? selectTrailer(videos.results) : null;

  if (isLoading) return <DetailsHeroSkeleton />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <AlertCircle className="size-10 text-destructive" />
        <p className="text-sm text-muted-foreground">
          {error?.message ?? "Erro ao carregar detalhes."}
        </p>
      </div>
    );
  }

  if (!detail) return null;

  const year = detail.first_air_date?.split("-")[0] ?? "—";
  const genreNames = detail.genres.map((g) => g.name);

  // Build a Movie-like object for the request modal
  const movieForRequest = {
    id: detail.id,
    title: detail.name,
    overview: detail.overview,
    poster_path: detail.poster_path,
    backdrop_path: detail.backdrop_path,
    release_date: detail.first_air_date,
    vote_average: detail.vote_average,
    vote_count: detail.vote_count,
    genre_ids: detail.genres.map((g) => g.id),
    original_language: detail.original_language,
  };

  return (
    <div className="pb-16">
      <DetailsHero
        backdropPath={detail.backdrop_path}
        posterPath={detail.poster_path}
        trailerKey={trailer?.key ?? null}
      >
        <div className="max-w-3xl animate-in fade-in slide-in-from-bottom-2 duration-700">
          <TitleHeading mediaType="tv" tmdbId={detail.id} title={detail.name} />

          {detail.tagline && (
            <p className="mt-4 text-lg italic text-white/80 md:text-xl">
              {detail.tagline}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-base text-white/85 md:text-lg">
            <AgeRating mediaType="tv" id={detail.id} />
            {detail.vote_average > 0 && (
              <>
                <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                  <Star className="size-4 fill-yellow-400 text-yellow-400 md:size-5" />
                  {detail.vote_average.toFixed(1)}
                </span>
                <Dot />
              </>
            )}
            <span>{year}</span>
            <Dot />
            <span className="inline-flex items-center gap-1.5">
              <Tv className="size-4 md:size-5" />
              {detail.number_of_seasons}{" "}
              {detail.number_of_seasons === 1 ? "temporada" : "temporadas"}
            </span>
            <Dot />
            <span>
              {detail.number_of_episodes}{" "}
              {detail.number_of_episodes === 1 ? "episódio" : "episódios"}
            </span>
            {genreNames.length > 0 && (
              <>
                <Dot />
                <span className="text-white/75">{genreNames.join(" · ")}</span>
              </>
            )}
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5 empty:hidden">
            <JellyfinBadge tmdbId={detail.id} />
          </div>

          <ExpandableOverview
            text={detail.overview}
            className="mt-5 max-w-2xl"
          />

          <div className="mt-7 flex flex-wrap items-center gap-3">
            {jellyfin?.available && jellyfin.jellyfin_id ? (
              <Button className={heroPrimaryButtonClass} asChild>
                <a
                  href={`${JELLYFIN_URL}/web/index.html#!/details?id=${jellyfin.jellyfin_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Play className="size-5 fill-current" />
                  Assistir
                </a>
              </Button>
            ) : existing ? (
              <Button
                variant="ghost"
                className={heroSecondaryButtonClass}
                disabled
              >
                {
                  REQUEST_STATUS_LABELS[
                    existing.status as keyof typeof REQUEST_STATUS_LABELS
                  ]
                }
              </Button>
            ) : (
              <Button
                className={heroPrimaryButtonClass}
                onClick={() => setRequestModalOpen(true)}
              >
                <Plus className="size-5" />
                Solicitar série
              </Button>
            )}
            <Button
              variant="ghost"
              className={heroSecondaryButtonClass}
              onClick={() => toggle(movieForRequest)}
              disabled={watchlistPending}
            >
              {inList ? (
                <>
                  <BookmarkCheck className="size-5" />
                  Remover da minha lista
                </>
              ) : (
                <>
                  <BookmarkPlus className="size-5" />
                  Adicionar à minha lista
                </>
              )}
            </Button>
            {trailer && (
              <Button
                variant="ghost"
                className={heroSecondaryButtonClass}
                onClick={() => setTrailerOpen(true)}
              >
                <Clapperboard className="size-5" />
                Trailer
              </Button>
            )}
            <Button
              variant="ghost"
              className={heroSecondaryButtonClass}
              onClick={() => setPostModalOpen(true)}
            >
              <MessageSquare className="size-5" />
              Compartilhar
            </Button>
            <RequestModal
              movie={movieForRequest}
              mediaType="tv"
              open={requestModalOpen}
              onOpenChange={setRequestModalOpen}
            />
            <CreatePostModal
              movie={{
                ...movieForRequest,
                media_type: "tv",
                name: detail.name,
              }}
              open={postModalOpen}
              onOpenChange={setPostModalOpen}
            />
          </div>
        </div>
        {trailer && (
          <TrailerModal
            trailerKey={trailer.key}
            title={detail.name}
            open={trailerOpen}
            onOpenChange={setTrailerOpen}
          />
        )}
      </DetailsHero>

      {/* Onde assistir + nota do usuário */}
      <div className="relative z-10 -mt-4 flex flex-wrap items-start gap-x-12 gap-y-6 md:-mt-8">
        {watchProviders && (
          <div className="space-y-2.5">
            <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Onde assistir
            </p>
            <MovieWatchProviders providers={watchProviders} />
          </div>
        )}
        <div className="space-y-2.5">
          <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Sua nota
          </p>
          <StarRating tmdbId={detail.id} />
        </div>
      </div>

      {/* Cast */}
      <section className="mt-14 space-y-5">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Elenco
        </h2>
        <MovieCastList cast={credits?.cast ?? []} />
      </section>

    </div>
  );
}

function Dot() {
  return (
    <span aria-hidden className="text-white/50">
      ·
    </span>
  );
}
