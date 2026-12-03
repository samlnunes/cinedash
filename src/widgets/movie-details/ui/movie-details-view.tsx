import {
  AlertCircle,
  BookmarkCheck,
  BookmarkPlus,
  Clapperboard,
  MessageSquare,
  Play,
  Plus,
  Star,
} from "lucide-react";
import { AgeRating } from "@/shared/ui/age-rating";
import { useState } from "react";
import { Button } from "@/shared/ui/button";
import type { Movie, WatchProviderCountry } from "@/entities/movie";
import {
  useMovieDetailsQuery,
  TrailerModal,
  MovieCastList,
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

interface MovieDetailsViewProps {
  movieId: number;
}

export function MovieDetailsView({ movieId }: MovieDetailsViewProps) {
  const {
    detail,
    credits,
    trailer,
    watchProviders,
    isLoading,
    isError,
    error,
    refetch,
  } = useMovieDetailsQuery(movieId);

  if (isLoading) return <DetailsHeroSkeleton />;

  if (isError) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <AlertCircle className="size-10 text-destructive" />
        <p className="text-sm text-muted-foreground">
          {error?.message ?? "Erro ao carregar detalhes do filme."}
        </p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          Tentar novamente
        </Button>
      </div>
    );
  }

  if (!detail) return null;

  const year = detail.release_date?.split("-")[0] ?? "—";
  const runtime = detail.runtime
    ? `${Math.floor(detail.runtime / 60)}h ${detail.runtime % 60}min`
    : null;
  const genreNames = detail.genres.map((g) => g.name);

  const movieForWatchlist: Movie = {
    id: detail.id,
    title: detail.title,
    overview: detail.overview,
    poster_path: detail.poster_path,
    backdrop_path: detail.backdrop_path,
    release_date: detail.release_date,
    vote_average: detail.vote_average,
    vote_count: detail.vote_count,
    genre_ids: detail.genres.map((g) => g.id),
    original_language: detail.original_language,
  };

  return (
    <div className="pb-16">
      <HeroSection
        title={detail.title}
        tagline={detail.tagline}
        overview={detail.overview}
        posterPath={detail.poster_path}
        backdropPath={detail.backdrop_path}
        year={year}
        runtime={runtime}
        rating={detail.vote_average}
        genreNames={genreNames}
        movie={movieForWatchlist}
        trailerKey={trailer?.key ?? null}
      />

      <ProvidersAndRating
        tmdbId={detail.id}
        watchProviders={watchProviders ?? undefined}
      />

      <section className="mt-14 space-y-5">
        <h2 className="text-2xl font-semibold tracking-tight md:text-3xl">
          Elenco
        </h2>
        <MovieCastList cast={credits?.cast ?? []} />
      </section>

    </div>
  );
}

function HeroSection({
  title,
  tagline,
  overview,
  posterPath,
  backdropPath,
  year,
  runtime,
  rating,
  genreNames,
  movie,
  trailerKey,
}: {
  title: string;
  tagline: string | null;
  overview: string;
  posterPath: string | null;
  backdropPath: string | null;
  year: string;
  runtime: string | null;
  rating: number;
  genreNames: string[];
  movie: Movie;
  trailerKey: string | null;
}) {
  const { toggle, isPending: watchlistPending } = useToggleWatchlist();
  const inList = useIsInWatchlist(movie.id);
  const { data: existing } = useHasRequested(movie.id);
  const { data: jellyfin } = useJellyfinAvailability(movie.id);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);

  return (
    <DetailsHero backdropPath={backdropPath} posterPath={posterPath} trailerKey={trailerKey}>
      <div className="max-w-3xl animate-in fade-in slide-in-from-bottom-2 duration-700">
        <TitleHeading mediaType="movie" tmdbId={movie.id} title={title} />

        {tagline && (
          <p className="mt-4 text-lg italic text-white/80 md:text-xl">
            {tagline}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-base text-white/85 md:text-lg">
          <AgeRating mediaType="movie" id={movie.id} />
          {rating > 0 && (
            <>
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <Star className="size-4 fill-yellow-400 text-yellow-400 md:size-5" />
                {rating.toFixed(1)}
              </span>
              <Dot />
            </>
          )}
          <span>{year}</span>
          {runtime && (
            <>
              <Dot />
              <span>{runtime}</span>
            </>
          )}
          {genreNames.length > 0 && (
            <>
              <Dot />
              <span className="text-white/75">{genreNames.join(" · ")}</span>
            </>
          )}
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 empty:hidden">
          <JellyfinBadge tmdbId={movie.id} />
        </div>

        <ExpandableOverview text={overview} className="mt-5 max-w-2xl" />

        <div className="mt-7 flex flex-wrap items-center gap-3">
          {jellyfin?.available && jellyfin.jellyfin_id ? (
            <Button className={heroPrimaryButtonClass} asChild>
              <a
                href={`${import.meta.env.VITE_JELLYFIN_URL}/web/index.html#!/details?id=${jellyfin.jellyfin_id}`}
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
              Solicitar filme
            </Button>
          )}
          <Button
            variant="ghost"
            className={heroSecondaryButtonClass}
            onClick={() => toggle(movie)}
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
          {trailerKey && (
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
            movie={movie}
            open={requestModalOpen}
            onOpenChange={setRequestModalOpen}
          />
          <CreatePostModal
            movie={movie}
            open={postModalOpen}
            onOpenChange={setPostModalOpen}
          />
        </div>
      </div>
      {trailerKey && (
        <TrailerModal
          trailerKey={trailerKey}
          title={title}
          open={trailerOpen}
          onOpenChange={setTrailerOpen}
        />
      )}
    </DetailsHero>
  );
}

function Dot() {
  return (
    <span aria-hidden className="text-white/50">
      ·
    </span>
  );
}

function ProvidersAndRating({
  tmdbId,
  watchProviders,
}: {
  tmdbId: number;
  watchProviders?: WatchProviderCountry;
}) {
  return (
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
        <StarRating tmdbId={tmdbId} />
      </div>
    </div>
  );
}
