import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Movie, PaginatedResponse, TvShow } from "@/entities/movie";
import { posterUrl } from "@/shared/api/tmdb/client";
import { ReleaseBadge } from "@/features/release-window";
import { CardLogo, detailLink, useHoverPreview } from "./title-preview";
import { t } from "@/shared/i18n";
import { OnServerBadge } from "@/features/library";
import { markHeroTransition } from "@/shared/lib/view-transition";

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
  /** Consulta o selo de cinema mesmo para filme antigo (relançamento em cartaz). */
  alwaysCheckRelease?: boolean;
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

export function fromTv(s: TvShow): RowItem {
  return {
    key: `tv-${s.id}`,
    kind: "tv",
    id: s.id,
    title: s.name,
    backdrop: s.backdrop_path,
    poster: s.poster_path,
    year: s.first_air_date?.slice(0, 4) || null,
    rating: s.vote_average,
  };
}

/** Fileira de cinemas: pode ser relançamento, então sempre checa o selo. */
export function fromNowPlaying(m: Movie): RowItem {
  return { ...fromMovie(m), alwaysCheckRelease: true };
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

export function RowTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-lg font-semibold tracking-tight sm:text-xl md:text-2xl">
      {children}
    </h2>
  );
}

/** Trilho horizontal com setas que avançam uma "página" por vez. */
export function Rail({ children }: { children: ReactNode }) {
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
          aria-label={t("Anteriores")}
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
          aria-label={t("Próximos")}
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
export const CARD_WIDTH =
  "w-[44vw] sm:w-[30vw] md:w-[29vw] lg:w-[22.5vw] xl:w-[18vw] max-w-[420px]";

function LandscapeCard({ item }: { item: RowItem }) {
  // No desktop, parar o mouse em cima abre a prévia ampliada (portal).
  const { anchorRef, onEnter, onLeave, preview } = useHoverPreview(item);
  return (
    <div
      ref={anchorRef}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      className={`group/card relative shrink-0 snap-start ${CARD_WIDTH}`}
    >
      <Link
        {...detailLink(item)}
        aria-label={item.title}
        onClick={markHeroTransition}
        className="relative block aspect-video overflow-hidden rounded-md bg-muted shadow-sm outline-none ring-0 ring-white/0 transition-[box-shadow] duration-300 focus-visible:ring-2 focus-visible:ring-white/70"
      >
        <img
          src={posterUrl(item.backdrop, "w780")}
          alt=""
          loading="lazy"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        <div className="absolute inset-0 flex items-end p-3">
          <CardLogo item={item} />
        </div>
        {item.kind === "movie" && (
          <ReleaseBadge movieId={item.id} releaseDate={item.alwaysCheckRelease ? null : item.movie?.release_date} className="absolute left-2 top-2" />
        )}
        <OnServerBadge tmdbId={item.id} kind={item.kind} className="absolute right-2 top-2" />
      </Link>
      {preview}
    </div>
  );
}

function Top10Strip({ items }: { items: RowItem[] }) {
  return (
    <Rail>
      {items.map((item, i) => (
        <Top10Card key={item.key} item={item} rank={i + 1} />
      ))}
    </Rail>
  );
}

/** Altura do dígito (topo ao baseline) em relação ao font-size, medida na fonte real. */
function useDigitMetrics() {
  const [m, setM] = useState({ ascent: 0.72, widths: {} as Record<string, number> });
  useEffect(() => {
    let alive = true;
    const measure = () => {
      const ctx = document.createElement("canvas").getContext("2d");
      if (!ctx) return;
      ctx.font = '900 100px "Manrope", sans-serif';
      const ascent = ctx.measureText("0123456789").actualBoundingBoxAscent / 100;
      const widths: Record<string, number> = {};
      for (let n = 1; n <= 10; n++) widths[n] = ctx.measureText(String(n)).width / 100;
      if (alive && ascent > 0) setM({ ascent, widths });
    };
    measure();
    document.fonts?.ready.then(measure);
    return () => {
      alive = false;
    };
  }, []);
  return m;
}

/** Número do ranking com exatamente a altura do pôster (desenhado em SVG). */
function RankNumber({ rank }: { rank: number }) {
  const { ascent, widths } = useDigitMetrics();
  // viewBox com 100 de altura = altura do dígito; fonte escalada para isso.
  const fontSize = 100 / ascent;
  const tracking = -fontSize * 0.06;
  const chars = String(rank).length;
  const width = (widths[rank] ?? 0.6 * chars) * fontSize + tracking * (chars - 1) + 6;
  return (
    <svg
      aria-hidden
      viewBox={`0 -2 ${width} 104`}
      // altura do pôster (1,5 × largura); largura proporcional ao número
      style={{
        height: "calc(var(--pw) * 1.5)",
        width: `calc(var(--pw) * 1.5 * ${width / 104})`,
        // o pôster cobre ~30% da direita do número (ele "se esconde" atrás)
        marginRight: `calc(var(--pw) * 1.5 * ${(width / 104) * -0.3})`,
      }}
      className="pointer-events-none shrink-0 select-none overflow-visible"
    >
      <text
        x={3}
        y={100}
        fontSize={fontSize}
        fontWeight={900}
        fontFamily='"Manrope", sans-serif'
        letterSpacing={tracking}
        className="fill-background stroke-muted-foreground"
        strokeWidth={2.5}
        paintOrder="stroke"
      >
        {rank}
      </text>
    </svg>
  );
}

function Top10Card({ item, rank }: { item: RowItem; rank: number }) {
  const { anchorRef, onEnter, onLeave, preview } = useHoverPreview(item);
  return (
    <div
      ref={anchorRef}
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      // --pw = largura do pôster; o card tem a largura do número + pôster
      className="relative shrink-0 snap-start [--pw:min(27vw,166px)] sm:[--pw:min(18.7vw,166px)] md:[--pw:min(14vw,166px)] lg:[--pw:min(10.9vw,166px)] xl:[--pw:min(8.8vw,166px)]"
    >
      <Link
        {...detailLink(item)}
        aria-label={t("{rank}º: {title}", { rank, title: item.title })}
        onClick={markHeroTransition}
        className="group/top flex items-end outline-none"
      >
        <RankNumber rank={rank} />
        {/* Pôster encostado no número, cobrindo um pouco dele (como na Netflix) */}
        <span className="relative shrink-0" style={{ width: "var(--pw)" }}>
          <img
            src={posterUrl(item.poster, "w342")}
            alt=""
            loading="lazy"
            className="aspect-[2/3] w-full rounded-md object-cover shadow-lg group-focus-visible/top:ring-2 group-focus-visible/top:ring-ring"
          />
          {item.kind === "movie" && (
            <ReleaseBadge
              movieId={item.id}
              releaseDate={item.alwaysCheckRelease ? null : item.movie?.release_date}
              className="absolute bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap"
            />
          )}
          <OnServerBadge tmdbId={item.id} kind={item.kind} className="absolute right-1.5 top-1.5" />
        </span>
      </Link>
      {preview}
    </div>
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
