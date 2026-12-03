import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Check, Plus, Star } from "lucide-react";
import type { Movie, PaginatedResponse, TvShow } from "@/entities/movie";
import { useIsInWatchlist, useToggleWatchlist } from "@/features/watchlist";
import { posterUrl } from "@/shared/api/tmdb/client";

/** Item de fileira normalizado (filme ou série). */
export interface RowItem {
  key: string;
  kind: "movie" | "tv";
  id: number;
  title: string;
  backdrop: string | null;
  poster: string | null;
  year: string | null;
  rating: number;
  /** Só filmes entram na "Minha lista". */
  movie?: Movie;
}

type TrendingResult = Movie & {
  media_type?: string;
  name?: string;
  first_air_date?: string;
};

export function fromMovie(m: Movie): RowItem {
  return {
    key: `movie-${m.id}`,
    kind: "movie",
    id: m.id,
    title: m.title,
    backdrop: m.backdrop_path,
    poster: m.poster_path,
    year: m.release_date?.slice(0, 4) || null,
    rating: m.vote_average,
    movie: m,
  };
}

export function fromTv(t: TvShow): RowItem {
  return {
    key: `tv-${t.id}`,
    kind: "tv",
    id: t.id,
    title: t.name,
    backdrop: t.backdrop_path,
    poster: t.poster_path,
    year: t.first_air_date?.slice(0, 4) || null,
    rating: t.vote_average,
  };
}

/** Resultado de /trending/all: separa filme e série; ignora pessoas. */
export function fromTrending(r: TrendingResult): RowItem | null {
  if (r.media_type === "tv") {
    return fromTv({
      ...r,
      name: r.name ?? r.title,
      first_air_date: r.first_air_date ?? "",
    } as TvShow);
  }
  if (r.media_type && r.media_type !== "movie") return null;
  return fromMovie(r);
}

function useInView<T extends Element>(rootMargin = "400px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || inView) return;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && setInView(true),
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [inView, rootMargin]);
  return [ref, inView] as const;
}

/**
 * Fileira que busca os próprios dados só quando chega perto da tela.
 * Itens sem arte horizontal ficam de fora (o card é 16:9, como na Netflix).
 */
export function QueryRow<T>({
  title,
  queryKey,
  queryFn,
  map,
  variant = "landscape",
}: {
  title: string;
  queryKey: readonly unknown[];
  queryFn: () => Promise<PaginatedResponse<T>>;
  map: (item: T) => RowItem | null;
  variant?: "landscape" | "top10";
}) {
  const [ref, inView] = useInView<HTMLElement>();
  const { data, isLoading } = useQuery({
    queryKey: ["rows", ...queryKey],
    queryFn,
    enabled: inView,
    staleTime: 1000 * 60 * 30,
  });

  const items = (data?.results ?? [])
    .map(map)
    .filter((i): i is RowItem => !!i && !!(variant === "top10" ? i.poster : i.backdrop));

  // Sem nada para mostrar depois de carregar: a fileira some.
  if (data && items.length === 0) return null;

  return (
    <section ref={ref} className="space-y-2">
      <RowTitle>{title}</RowTitle>
      {!inView || isLoading ? (
        <RowSkeleton variant={variant} />
      ) : variant === "top10" ? (
        <Top10Strip items={items.slice(0, 10)} />
      ) : (
        <RowStrip items={items} />
      )}
    </section>
  );
}

/** Fileira com itens já carregados (ex.: recomendações). */
export function StaticRow({ title, items }: { title: ReactNode; items: RowItem[] }) {
  const visible = items.filter((i) => i.backdrop);
  if (visible.length === 0) return null;
  return (
    <section className="space-y-2">
      <RowTitle>{title}</RowTitle>
      <RowStrip items={visible} />
    </section>
  );
}

function RowTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
      {children}
    </h2>
  );
}

/** Trilho horizontal com setas que avançam uma "página" por vez. */
function Rail({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  const check = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setCanLeft(el.scrollLeft > 4);
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    check();
    const el = ref.current;
    if (!el) return;
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => {
      el.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, [check]);

  const page = (dir: -1 | 1) => {
    const el = ref.current;
    if (!el) return;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" });
  };

  const arrow =
    "absolute top-0 bottom-0 z-20 hidden w-10 items-center justify-center bg-background/60 text-foreground opacity-0 backdrop-blur-[2px] transition-opacity hover:bg-background/80 group-hover/rail:opacity-100 focus-visible:opacity-100 md:flex";

  return (
    <div className="group/rail relative">
      {canLeft && (
        <button
          type="button"
          aria-label="Anteriores"
          onClick={() => page(-1)}
          className={`${arrow} -left-4 sm:-left-[4vw] sm:w-[4vw] rounded-r-md`}
        >
          <ChevronLeft className="size-7" />
        </button>
      )}
      {/* Trilho sangra até as bordas da tela; o snap respeita o recuo da página */}
      <div
        ref={ref}
        className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto overflow-y-hidden px-4 py-2 sm:-mx-[4vw] sm:scroll-px-[4vw] sm:gap-3 sm:px-[4vw]"
      >
        {children}
      </div>
      {canRight && (
        <button
          type="button"
          aria-label="Próximos"
          onClick={() => page(1)}
          className={`${arrow} -right-4 sm:-right-[4vw] sm:w-[4vw] rounded-l-md`}
        >
          <ChevronRight className="size-7" />
        </button>
      )}
    </div>
  );
}

function RowStrip({ items }: { items: RowItem[] }) {
  return (
    <Rail>
      {items.map((item) => (
        <LandscapeCard key={item.key} item={item} />
      ))}
    </Rail>
  );
}

// ~2 / 3 / 4 / 5 cards por tela; maiores que antes (pedido: "tá tudo muito pequeno")
const CARD_WIDTH =
  "w-[44vw] sm:w-[30vw] md:w-[29vw] lg:w-[22.5vw] xl:w-[18vw] max-w-[420px]";

function detailLink(item: RowItem) {
  return item.kind === "movie"
    ? ({ to: "/movie/$movieId", params: { movieId: String(item.id) } } as const)
    : ({ to: "/tv/$tvId", params: { tvId: String(item.id) } } as const);
}

function LandscapeCard({ item }: { item: RowItem }) {
  // Tudo acontece dentro do card: nada escapa do trilho (que corta no overflow)
  // e nada cobre o título da fileira.
  return (
    <div className={`group/card relative shrink-0 snap-start ${CARD_WIDTH}`}>
      <Link
        {...detailLink(item)}
        className="relative block aspect-video overflow-hidden rounded-md bg-muted shadow-sm outline-none ring-0 ring-white/0 transition-[box-shadow,transform] duration-300 ease-out hover:shadow-[0_10px_30px_-8px_rgba(0,0,0,0.8)] hover:ring-2 hover:ring-white/70 focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <img
          src={posterUrl(item.backdrop, "w780")}
          alt={item.title}
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover/card:scale-[1.06]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent transition-opacity duration-300 group-hover/card:from-black/95 group-hover/card:via-black/50" />
        <div className="absolute inset-x-0 bottom-0 px-3 pb-2.5 transition-transform duration-300 ease-out md:group-hover/card:-translate-y-0.5">
          <p className="line-clamp-2 text-sm font-semibold leading-tight text-white drop-shadow sm:text-base lg:text-lg">
            {item.title}
          </p>
          {/* Detalhes que surgem no hover (desktop), dentro do próprio card */}
          <div className="hidden md:grid grid-rows-[0fr] opacity-0 transition-all duration-300 ease-out group-hover/card:grid-rows-[1fr] group-hover/card:opacity-100 group-focus-within/card:grid-rows-[1fr] group-focus-within/card:opacity-100">
            <div className="overflow-hidden">
              <div className="flex items-center gap-2 pt-1.5 text-xs text-white/75">
                {item.rating > 0 && (
                  <span className="inline-flex items-center gap-0.5 font-medium text-white">
                    <Star className="size-3 fill-yellow-400 text-yellow-400" />
                    {item.rating.toFixed(1)}
                  </span>
                )}
                {item.year && <span>{item.year}</span>}
                <span className="rounded border border-white/30 px-1 text-[10px] uppercase leading-4">
                  {item.kind === "movie" ? "Filme" : "Série"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </Link>
      {item.movie && (
        <div className="absolute right-2 top-2 hidden scale-90 opacity-0 transition-all duration-300 ease-out group-hover/card:scale-100 group-hover/card:opacity-100 group-focus-within/card:opacity-100 md:block">
          <WatchlistButton movie={item.movie} />
        </div>
      )}
    </div>
  );
}

function WatchlistButton({ movie }: { movie: Movie }) {
  const { toggle, isPending } = useToggleWatchlist();
  const inList = useIsInWatchlist(movie.id);
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => toggle(movie)}
      aria-label={inList ? "Remover da minha lista" : "Adicionar à minha lista"}
      title={inList ? "Remover da minha lista" : "Adicionar à minha lista"}
      className="flex size-7 items-center justify-center rounded-full border border-white/50 bg-black/60 text-white backdrop-blur-sm transition hover:border-white hover:bg-black/80 disabled:opacity-50"
    >
      {inList ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
    </button>
  );
}

function Top10Strip({ items }: { items: RowItem[] }) {
  return (
    <Rail>
      {items.map((item, i) => (
        <Link
          key={item.key}
          {...detailLink(item)}
          aria-label={`${i + 1}º: ${item.title}`}
          className="group/top relative flex shrink-0 snap-start items-end outline-none w-[52vw] sm:w-[36vw] md:w-[27vw] lg:w-[21vw] xl:w-[17vw] max-w-[320px]"
        >
          <span
            aria-hidden
            className="pointer-events-none select-none text-[34vw] sm:text-[22vw] md:text-[16vw] lg:text-[12vw] xl:text-[10vw] min-[1920px]:text-[190px] font-black leading-[0.75] tracking-tighter text-background [-webkit-text-stroke:2px_var(--muted-foreground)]"
          >
            {i + 1}
          </span>
          <img
            src={posterUrl(item.poster, "w342")}
            alt={item.title}
            loading="lazy"
            className="relative -ml-[6%] aspect-[2/3] w-[52%] rounded-md object-cover shadow-lg transition-transform duration-300 group-hover/top:scale-[1.03] group-focus-visible/top:ring-2 group-focus-visible/top:ring-ring"
          />
        </Link>
      ))}
    </Rail>
  );
}

function RowSkeleton({ variant }: { variant: "landscape" | "top10" }) {
  return (
    <div className="flex gap-2 overflow-hidden sm:gap-3">
      {Array.from({ length: 7 }, (_, i) => (
        <div
          key={i}
          className={`shrink-0 animate-pulse rounded-md bg-muted ${
            variant === "top10"
              ? "aspect-[2/3] w-[26vw] sm:w-[18vw] md:w-[13vw] lg:w-[10vw] max-w-[160px]"
              : `aspect-video ${CARD_WIDTH}`
          }`}
        />
      ))}
    </div>
  );
}
