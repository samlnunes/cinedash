import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Play, Plus, Volume2, VolumeX } from "lucide-react";
import { useIsInWatchlist, useToggleWatchlist } from "@/features/watchlist";
import { selectTrailer, VIDEO_LANGUAGE_PARAMS } from "@/entities/movie";
import { useTitleLogo } from "@/features/movie-details";
import { useJellyfinLibrary } from "@/features/jellyfin";
import { tmdbFetch, posterUrl } from "@/shared/api/tmdb/client";
import { AgeRatingBadge } from "@/shared/ui/age-rating";
import { ReleaseBadge } from "@/features/release-window";
import { youtubeLanguageParams } from "@/shared/lib/content-language";
import { canPlayWithSound, readSoundPref, writeSoundPref } from "@/shared/lib/sound-pref";
import type { RowItem } from "./title-rows";
import { t } from "@/shared/i18n";

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL;
/** Evento para o trailer do topo pausar enquanto uma prévia está aberta. */
export const PREVIEW_EVENT = "cinedash:preview";
const OPEN_DELAY_MS = 550;
const TRAILER_DELAY_MS = 900;

interface PreviewData {
  genres: string[];
  certification: string | null;
  runtime: number | null;
  seasons: number | null;
  trailerKey: string | null;
}

async function fetchPreview(kind: "movie" | "tv", id: number): Promise<PreviewData> {
  const d = await tmdbFetch<any>(`/${kind}/${id}`, {
    language: "pt-BR",
    append_to_response: kind === "movie" ? "videos,release_dates" : "videos,content_ratings",
    include_video_language: VIDEO_LANGUAGE_PARAMS.include_video_language,
  });
  const certification =
    kind === "movie"
      ? ((d.release_dates?.results ?? [])
          .find((r: any) => r.iso_3166_1 === "BR")
          ?.release_dates?.map((x: any) => x.certification)
          .find(Boolean) ?? null)
      : ((d.content_ratings?.results ?? []).find((r: any) => r.iso_3166_1 === "BR")?.rating ??
        null);
  return {
    genres: (d.genres ?? []).map((g: { name: string }) => g.name),
    certification,
    runtime: d.runtime ?? null,
    seasons: d.number_of_seasons ?? null,
    trailerKey: selectTrailer(d.videos?.results ?? [])?.key ?? null,
  };
}

export function detailLink(item: RowItem) {
  return item.kind === "movie"
    ? ({ to: "/movie/$movieId", params: { movieId: String(item.id) } } as const)
    : ({ to: "/tv/$tvId", params: { tvId: String(item.id) } } as const);
}

/** Logo oficial do título (TMDB) sobre a arte; sem logo, o nome em texto. */
export function CardLogo({ item, className = "" }: { item: RowItem; className?: string }) {
  const { data: logo, isLoading } = useTitleLogo(item.kind, item.id);
  const [failed, setFailed] = useState(false);
  if (isLoading) return null;
  if (logo && !failed) {
    return (
      <img
        src={posterUrl(logo.file_path, "w500")}
        alt={item.title}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`block max-h-[38%] max-w-[62%] object-contain object-left-bottom drop-shadow-[0_2px_8px_rgba(0,0,0,0.6)] ${className}`}
      />
    );
  }
  return (
    <p className="line-clamp-2 text-sm font-semibold leading-tight text-white drop-shadow sm:text-base lg:text-lg">
      {item.title}
    </p>
  );
}

/**
 * Prévia ampliada no hover (como na Netflix): o card cresce por cima dos
 * vizinhos, toca o trailer e mostra ações e detalhes. Renderizada num portal
 * para não ser cortada pelo trilho.
 */
export function useHoverPreview(item: RowItem) {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const close = useCallback(() => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
    setRect(null);
  }, []);

  const onEnter = useCallback(() => {
    if (!window.matchMedia("(hover: hover) and (min-width: 768px)").matches) return;
    clearTimeout(closeTimer.current);
    clearTimeout(openTimer.current);
    openTimer.current = setTimeout(() => {
      const el = anchorRef.current;
      if (el) setRect(el.getBoundingClientRect());
    }, OPEN_DELAY_MS);
  }, []);

  const onLeave = useCallback(() => {
    clearTimeout(openTimer.current);
    closeTimer.current = setTimeout(() => setRect(null), 80);
  }, []);

  const keepOpen = useCallback(() => clearTimeout(closeTimer.current), []);

  // Rolar a página/trilho ou sair da aba fecha a prévia.
  useEffect(() => {
    if (!rect) return;
    window.addEventListener("scroll", close, { capture: true, passive: true });
    window.addEventListener("blur", close);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      window.removeEventListener("blur", close);
    };
  }, [rect, close]);

  useEffect(() => () => close(), [close]);

  const preview =
    rect && typeof document !== "undefined"
      ? createPortal(
          <PreviewCard item={item} rect={rect} onEnter={keepOpen} onLeave={onLeave} />,
          document.body,
        )
      : null;

  return { anchorRef, onEnter, onLeave, preview };
}

function PreviewCard({
  item,
  rect,
  onEnter,
  onLeave,
}: {
  item: RowItem;
  rect: DOMRect;
  onEnter: () => void;
  onLeave: () => void;
}) {
  const { data } = useQuery({
    queryKey: ["preview", item.kind, item.id],
    queryFn: () => fetchPreview(item.kind, item.id),
    staleTime: 1000 * 60 * 60,
  });
  const { data: library } = useJellyfinLibrary();
  const jellyfinId = (item.kind === "tv" ? library?.tv : library?.movies)?.[String(item.id)];

  // Geometria: 1,5× o card, centrado nele e sem passar das bordas da tela.
  const vw = document.documentElement.clientWidth;
  const width = Math.min(rect.width * 1.5, vw - 32);
  const imageH = (width * 9) / 16;
  const left = Math.max(16, Math.min(rect.left + rect.width / 2 - width / 2, vw - width - 16));
  const top = rect.top + window.scrollY + rect.height / 2 - imageH / 2;
  const originX = rect.left + rect.width / 2 - left;
  const startScale = rect.width / width;

  const [entered, setEntered] = useState(false);
  useEffect(() => {
    const r = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(r);
  }, []);

  // Pausa o trailer do topo enquanto a prévia está aberta.
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(PREVIEW_EVENT, { detail: { open: true } }));
    return () => {
      window.dispatchEvent(new CustomEvent(PREVIEW_EVENT, { detail: { open: false } }));
    };
  }, []);

  const meta = [
    item.kind === "movie" ? t("Filme") : t("Série"),
    data?.runtime ? t("{h}h {m}min", { h: Math.floor(data.runtime / 60), m: data.runtime % 60 }) : null,
    data?.seasons
      ? data.seasons === 1
        ? t("{n} temporada", { n: data.seasons })
        : t("{n} temporadas", { n: data.seasons })
      : null,
    item.year,
  ].filter(Boolean);

  const circle =
    "flex size-9 items-center justify-center rounded-full border-2 border-white/45 bg-[#2a2a2a]/70 text-white transition hover:border-white";

  return (
    <div
      onMouseEnter={onEnter}
      onMouseLeave={onLeave}
      style={{
        position: "absolute",
        top,
        left,
        width,
        transformOrigin: `${originX}px ${imageH / 2}px`,
        transform: `scale(${entered ? 1 : startScale})`,
        opacity: entered ? 1 : 0.6,
      }}
      className="z-50 overflow-hidden rounded-md bg-[#181818] text-white shadow-[0_12px_40px_rgba(0,0,0,0.75)] transition-[transform,opacity] duration-300 ease-out"
    >
      <Link {...detailLink(item)} className="relative block aspect-video overflow-hidden bg-black">
        <img
          src={posterUrl(item.backdrop ?? item.poster, "w780")}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        {data?.trailerKey && <PreviewTrailer trailerKey={data.trailerKey} />}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-full items-end p-4">
          <CardLogo item={item} className="max-h-[45%] max-w-[55%]" />
        </div>
      </Link>

      <div className="space-y-3 p-4">
        <div className="flex items-center gap-2">
          {/* Play só quando o título está no servidor. */}
          {jellyfinId ? (
            <a
              href={`${JELLYFIN_URL}/web/index.html#!/details?id=${jellyfinId}`}
              target="_blank"
              rel="noreferrer"
              aria-label={t("Assistir")}
              title={t("Assistir")}
              className="flex size-9 items-center justify-center rounded-full bg-white text-black transition hover:bg-white/85"
            >
              <Play className="ml-0.5 size-4 fill-current" />
            </a>
          ) : null}
          {item.movie && <PreviewWatchlist item={item} className={circle} />}
          <Link
            {...detailLink(item)}
            aria-label={t("Mais informações")}
            title={t("Mais informações")}
            className={`${circle} ml-auto`}
          >
            <ChevronDown className="size-5" />
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/80">
          {meta.map((m, i) => (
            <span key={i} className={i === 0 ? "font-medium text-white" : ""}>
              {m}
            </span>
          ))}
          <AgeRatingBadge rating={data?.certification} className="size-6 text-xs" />
          {item.kind === "movie" && <ReleaseBadge movieId={item.id} releaseDate={item.alwaysCheckRelease ? null : item.movie?.release_date} />}
        </div>

        {data && data.genres.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-1.5 text-sm text-white">
            {data.genres.slice(0, 3).map((g, i) => (
              <span key={g} className="inline-flex items-center gap-1.5">
                {i > 0 && <span aria-hidden className="text-white/40">•</span>}
                {g}
              </span>
            ))}
          </p>
        )}
      </div>
    </div>
  );
}

function PreviewWatchlist({ item, className }: { item: RowItem; className: string }) {
  const { toggle, isPending } = useToggleWatchlist();
  const inList = useIsInWatchlist(item.id);
  if (!item.movie) return null;
  const movie = item.movie;
  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => toggle(movie)}
      aria-label={inList ? t("Remover da minha lista") : t("Adicionar à minha lista")}
      title={inList ? t("Remover da minha lista") : t("Adicionar à minha lista")}
      className={`${className} disabled:opacity-50`}
    >
      {inList ? <Check className="size-4" /> : <Plus className="size-4" />}
    </button>
  );
}

/** Trailer da prévia: começa mudo, liga o som se a preferência permitir. */
function PreviewTrailer({ trailerKey }: { trailerKey: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [armed, setArmed] = useState(false);
  const [shown, setShown] = useState(false);
  const showTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [muted, setMuted] = useState(true);
  const soundApplied = useRef(false);

  const command = useCallback((func: string) => {
    iframeRef.current?.contentWindow?.postMessage(
      JSON.stringify({ event: "command", func, args: [] }),
      "*",
    );
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setArmed(true), TRAILER_DELAY_MS);
    return () => {
      clearTimeout(timer);
      clearTimeout(showTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!armed) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow) return;
      let msg: any;
      try {
        msg = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      if (typeof msg?.info?.muted === "boolean") setMuted(msg.info.muted);
      const state =
        msg?.event === "onStateChange"
          ? msg.info
          : msg?.event === "infoDelivery"
            ? msg.info?.playerState
            : undefined;
      if (state === 1) {
        clearTimeout(showTimer.current);
        showTimer.current = setTimeout(() => setShown(true), 700);
        if (!soundApplied.current) {
          soundApplied.current = true;
          if (readSoundPref() && canPlayWithSound()) command("unMute");
        }
      }
      if (state === 2 || state === 0) {
        clearTimeout(showTimer.current);
        setShown(false);
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [armed, command]);

  if (!armed) return null;

  const params = new URLSearchParams({
    autoplay: "1",
    mute: "1",
    controls: "0",
    rel: "0",
    playsinline: "1",
    modestbranding: "1",
    iv_load_policy: "3",
    disablekb: "1",
    enablejsapi: "1",
    ...youtubeLanguageParams(),
    origin: window.location.origin,
  });

  return (
    <>
      <iframe
        ref={iframeRef}
        src={`https://www.youtube-nocookie.com/embed/${trailerKey}?${params}`}
        title="Trailer"
        allow="autoplay; encrypted-media"
        tabIndex={-1}
        onLoad={() =>
          iframeRef.current?.contentWindow?.postMessage(
            JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
            "*",
          )
        }
        className={`pointer-events-none absolute left-1/2 top-1/2 h-full w-full -translate-x-1/2 -translate-y-1/2 scale-[1.35] transition-opacity duration-700 ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      />
      {shown && (
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            command(muted ? "unMute" : "mute");
            setMuted(!muted);
            writeSoundPref(muted);
          }}
          aria-label={muted ? t("Ativar som") : t("Desativar som")}
          className="absolute bottom-3 right-3 z-10 flex size-8 items-center justify-center rounded-full border border-white/50 bg-black/40 text-white transition hover:border-white"
        >
          {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
        </button>
      )}
    </>
  );
}
