import { useCallback, useEffect, useRef, useState } from "react";
import { useQueries } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Play,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import { Button } from "@/shared/ui/button";
import type { RecentJellyfinMovie } from "@/features/jellyfin";
import { selectTrailer, VIDEO_LANGUAGE_PARAMS } from "@/entities/movie";

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL;
const IMAGE_BASE = import.meta.env.VITE_TMDB_IMAGE_BASE;

/** Tempo em cada slide quando não há trailer tocando. */
const AUTOPLAY_MS = 9000;
/** Espera antes de começar o trailer (como na Netflix: primeiro a arte, depois o vídeo). */
const TRAILER_DELAY_MS = 2500;
/** Sem mexer o mouse por esse tempo (com trailer tocando), esconde as infos. */
const IDLE_HIDE_MS = 3500;

const SOUND_PREF_KEY = "cinedash:trailer-sound";

/** Preferência de som dos trailers; padrão = com som. */
function readSoundPref(): boolean {
  try {
    return localStorage.getItem(SOUND_PREF_KEY) !== "off";
  } catch {
    return true;
  }
}

function writeSoundPref(on: boolean) {
  try {
    localStorage.setItem(SOUND_PREF_KEY, on ? "on" : "off");
  } catch {
    /* modo privado etc. */
  }
}

/**
 * O navegador só deixa tocar com som depois de alguma interação do usuário
 * com a página; antes disso, desmutar faria o YouTube pausar o vídeo.
 */
function canPlayWithSound(): boolean {
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
    .userActivation;
  return ua ? ua.hasBeenActive : true;
}

interface TmdbLogo {
  file_path: string;
  aspect_ratio: number;
  iso_639_1: string | null;
}

interface BillboardData {
  title: string;
  overview: string;
  backdrop_path: string | null;
  year: string | null;
  rating: number | null;
  runtime: number | null;
  genres: Array<{ id: number; name: string }>;
  logo: TmdbLogo | null;
  trailerKey: string | null;
}

async function fetchBillboard(tmdbId: string): Promise<BillboardData> {
  const params = new URLSearchParams({
    language: "pt-BR",
    append_to_response: "images,videos",
    include_image_language: "pt,en,null",
    include_video_language: VIDEO_LANGUAGE_PARAMS.include_video_language,
  });
  const res = await fetch(
    `https://api.themoviedb.org/3/movie/${tmdbId}?${params}`,
    { headers: { Authorization: `Bearer ${import.meta.env.VITE_TMDB_API_TOKEN}` } },
  );
  if (!res.ok) throw new Error(`TMDB ${res.status}`);
  const d = await res.json();
  const logos: TmdbLogo[] = d.images?.logos ?? [];
  const logo =
    logos.find((l) => l.iso_639_1 === "pt") ??
    logos.find((l) => l.iso_639_1 === "en") ??
    logos[0] ??
    null;
  return {
    title: d.title,
    overview: d.overview,
    backdrop_path: d.backdrop_path,
    year: d.release_date?.slice(0, 4) ?? null,
    rating: d.vote_average ?? null,
    runtime: d.runtime ?? null,
    genres: d.genres ?? [],
    logo,
    trailerKey: selectTrailer(d.videos?.results ?? [])?.key ?? null,
  };
}

function backdropSrc(movie: RecentJellyfinMovie, data?: BillboardData) {
  return data?.backdrop_path
    ? `${IMAGE_BASE}/original${data.backdrop_path}`
    : `${JELLYFIN_URL}/Items/${movie.jellyfin_id}/Images/Backdrop?maxWidth=1920`;
}

function preload(src?: string) {
  if (!src) return;
  const img = new Image();
  img.src = src;
}

/** Trailer só no desktop, sem "economia de dados" e sem preferência por menos movimento. */
function useCanAutoplayTrailer() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(
      "(prefers-reduced-motion: no-preference)",
    );
    const saveData = (navigator as any).connection?.saveData === true;
    const update = () => setOk(mq.matches && !saveData);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return ok;
}

export function HeroBillboard({ movies }: { movies: RecentJellyfinMovie[] }) {
  const count = movies.length;
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStart = useRef(0);

  // Topo visível na tela? Fora dela, o trailer pausa (e retoma ao voltar).
  const sectionRef = useRef<HTMLElement>(null);
  const hasMovie = movies.length > 0;
  const [inView, setInView] = useState(true);
  const inViewRef = useRef(true);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.intersectionRatio >= 0.35;
        inViewRef.current = visible;
        setInView(visible);
      },
      { threshold: [0, 0.35, 1] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMovie]);

  const queries = useQueries({
    queries: movies.map((m) => ({
      queryKey: ["hero-billboard", m.tmdb_id],
      queryFn: () => fetchBillboard(m.tmdb_id),
      staleTime: 1000 * 60 * 60,
    })),
  });

  const movie = movies[current];
  const query = queries[current];
  const data = query?.data;
  const nextIndex = (current + 1) % Math.max(count, 1);

  // --- trailer ---
  const canTrailer = useCanAutoplayTrailer();
  const ytCommand = useCallback(
    (func: string) =>
      iframeRef.current?.contentWindow?.postMessage(
        JSON.stringify({ event: "command", func, args: [] }),
        "*",
      ),
    [],
  );
  const [trailerArmed, setTrailerArmed] = useState(false); // iframe montado
  const [trailerPlaying, setTrailerPlaying] = useState(false); // vídeo de fato rodando
  // `muted` = estado real do player (todo trailer começa mudo p/ o autoplay
  // funcionar); `wantSound` = preferência do usuário, mantida entre trailers.
  const [muted, setMuted] = useState(true);
  const wantSoundRef = useRef(readSoundPref());
  const soundAppliedRef = useRef(false);
  const unmuteProbeUntilRef = useRef(0);
  const muteButtonRef = useRef<HTMLButtonElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const goTo = useCallback(
    (dir: "prev" | "next") =>
      setCurrent((i) =>
        dir === "next" ? (i + 1) % count : (i - 1 + count) % count,
      ),
    [count],
  );

  // Reset do trailer a cada troca de slide
  useEffect(() => {
    setTrailerArmed(false);
    setTrailerPlaying(false);
    setMuted(true);
    soundAppliedRef.current = false;
    if (!canTrailer || !data?.trailerKey) return;
    const t = setTimeout(() => setTrailerArmed(true), TRAILER_DELAY_MS);
    return () => clearTimeout(t);
  }, [current, canTrailer, data?.trailerKey]);

  // Eventos do player do YouTube (sem carregar a IFrame API inteira)
  useEffect(() => {
    if (!trailerArmed) return;
    const onMessage = (e: MessageEvent) => {
      if (!String(e.origin).includes("youtube")) return;
      if (e.source !== iframeRef.current?.contentWindow) return;
      let msg: any;
      try {
        msg = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
      } catch {
        return;
      }
      const state =
        msg?.event === "onStateChange"
          ? msg.info
          : msg?.event === "infoDelivery"
            ? msg.info?.playerState
            : undefined;
      if (state === 1) {
        setTrailerPlaying(true);
        // começou a tocar com o topo fora da tela: pausa até voltar
        if (!inViewRef.current) ytCommand("pauseVideo");
        // Aplica a preferência de som uma vez por trailer, quando ele começa.
        if (!soundAppliedRef.current) {
          soundAppliedRef.current = true;
          if (wantSoundRef.current) {
            // Sem clique na página o navegador pode recusar o som (e o
            // YouTube pausa o vídeo). Tenta mesmo assim — o Chrome libera em
            // sites onde a pessoa costuma ver vídeo — e, se pausar, volta mudo.
            if (!canPlayWithSound()) {
              unmuteProbeUntilRef.current = Date.now() + 2000;
            }
            ytCommand("unMute");
            setMuted(false);
          }
        }
      }
      if (
        state === 2 &&
        Date.now() < unmuteProbeUntilRef.current &&
        inViewRef.current
      ) {
        unmuteProbeUntilRef.current = 0;
        ytCommand("mute");
        ytCommand("playVideo");
        setMuted(true);
      }
      if (state === 0) {
        // terminou: volta para a arte e segue para o próximo
        setTrailerPlaying(false);
        setTrailerArmed(false);
        goTo("next");
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [trailerArmed, goTo, ytCommand]);

  // Trailer mudo só porque o navegador barrou o som: liga no primeiro
  // clique/tecla em qualquer lugar da página (menos no próprio botão de som).
  useEffect(() => {
    if (!trailerPlaying || !muted || !wantSoundRef.current) return;
    const onInteract = (e: Event) => {
      if (muteButtonRef.current?.contains(e.target as Node)) return;
      unmuteProbeUntilRef.current = 0;
      ytCommand("unMute");
      setMuted(false);
    };
    const opts = { capture: true, once: true } as const;
    window.addEventListener("pointerdown", onInteract, opts);
    window.addEventListener("keydown", onInteract, opts);
    return () => {
      window.removeEventListener("pointerdown", onInteract, opts);
      window.removeEventListener("keydown", onInteract, opts);
    };
  }, [trailerPlaying, muted, ytCommand]);

  const toggleMute = () => {
    const nextMuted = !muted;
    ytCommand(nextMuted ? "mute" : "unMute");
    setMuted(nextMuted);
    wantSoundRef.current = !nextMuted;
    writeSoundPref(!nextMuted);
  };

  useEffect(() => {
    if (!trailerArmed) return;
    ytCommand(inView ? "playVideo" : "pauseVideo");
  }, [inView, trailerArmed, ytCommand]);

  // Estilo Netflix: com o trailer tocando e sem mexer o mouse/teclado por
  // alguns segundos, as infos somem e fica só o vídeo.
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (!trailerPlaying) {
      setIdle(false);
      return;
    }
    let t = setTimeout(() => setIdle(true), IDLE_HIDE_MS);
    const wake = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), IDLE_HIDE_MS);
    };
    const events = ["mousemove", "keydown", "touchstart", "wheel"] as const;
    events.forEach((ev) => window.addEventListener(ev, wake, { passive: true }));
    return () => {
      clearTimeout(t);
      events.forEach((ev) => window.removeEventListener(ev, wake));
    };
  }, [trailerPlaying]);
  const fadeWhenIdle = `transition-opacity duration-700 ${idle ? "opacity-0" : "opacity-100"}`;

  // Rotação automática: para enquanto o trailer toca ou com mouse/foco em cima
  useEffect(() => {
    if (count <= 1 || paused || trailerArmed || !inView) return;
    const t = setTimeout(() => goTo("next"), AUTOPLAY_MS);
    return () => clearTimeout(t);
  }, [count, paused, trailerArmed, inView, current, goTo]);

  // Pré-carrega arte e logo do próximo slide (evita "piscar" na troca)
  const nextMovie = movies[nextIndex];
  const nextData = queries[nextIndex]?.data;
  useEffect(() => {
    if (!nextMovie) return;
    preload(backdropSrc(nextMovie, nextData));
    if (nextData?.logo) preload(`${IMAGE_BASE}/w500${nextData.logo.file_path}`);
  }, [nextMovie, nextData]);

  useEffect(() => {
    if (current >= count) setCurrent(0);
  }, [count, current]);

  if (!movie) return null;

  const title = data?.title ?? movie.title;
  const year = data?.year ?? movie.year;
  const rating = data?.rating ?? movie.rating;
  const runtime = data?.runtime
    ? `${Math.floor(data.runtime / 60)}h ${data.runtime % 60}min`
    : null;
  const ytParams = new URLSearchParams({
    autoplay: "1",
    mute: "1",
    controls: "0",
    rel: "0",
    playsinline: "1",
    modestbranding: "1",
    iv_load_policy: "3",
    disablekb: "1",
    enablejsapi: "1",
    origin: typeof window !== "undefined" ? window.location.origin : "",
  });

  return (
    <section
      ref={sectionRef}
      aria-roledescription="carrossel"
      aria-label="Adicionados recentemente ao servidor"
      tabIndex={0}
      className={`group/hero relative left-1/2 -ml-[50vw] w-screen -mt-[5.5rem] mb-4 overflow-hidden outline-none [container-type:size] h-[75svh] min-h-[440px] md:h-[100svh] md:min-h-[520px] ${idle ? "cursor-none" : ""}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setPaused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") goTo("next");
        if (e.key === "ArrowLeft") goTo("prev");
      }}
      onTouchStart={(e) => {
        touchStart.current = e.touches[0].clientX;
        setPaused(true);
      }}
      onTouchEnd={(e) => {
        const diff = touchStart.current - e.changedTouches[0].clientX;
        if (Math.abs(diff) > 50) goTo(diff > 0 ? "next" : "prev");
        setPaused(false);
      }}
    >
      {/* Artes: só atual, anterior e próxima recebem src; troca com crossfade */}
      <div className="absolute inset-0 bg-black">
        {movies.map((m, i) => {
          const near =
            i === current ||
            i === nextIndex ||
            i === (current - 1 + count) % count;
          return (
            <img
              key={m.tmdb_id}
              src={near ? backdropSrc(m, queries[i]?.data) : undefined}
              alt=""
              aria-hidden
              className={`absolute inset-0 h-full w-full object-cover object-[center_20%] transition-opacity duration-1000 ${
                i === current && !trailerPlaying ? "opacity-100" : "opacity-0"
              }`}
            />
          );
        })}

        {/* Trailer por cima da arte; só aparece quando já está tocando (sem tela preta) */}
        {trailerArmed && data?.trailerKey && (
          <iframe
            ref={iframeRef}
            key={`${movie.tmdb_id}-${data.trailerKey}`}
            src={`https://www.youtube-nocookie.com/embed/${data.trailerKey}?${ytParams}`}
            title={`Trailer de ${title}`}
            allow="autoplay; encrypted-media"
            tabIndex={-1}
            onLoad={() =>
              iframeRef.current?.contentWindow?.postMessage(
                JSON.stringify({ event: "listening", id: 1, channel: "widget" }),
                "*",
              )
            }
            className={`pointer-events-none absolute left-1/2 top-1/2 h-[max(100cqh,calc(100cqw*9/16))] w-[max(100cqw,calc(100cqh*16/9))] -translate-x-1/2 -translate-y-1/2 scale-[1.35] transition-opacity duration-700 ${
              trailerPlaying ? "opacity-100" : "opacity-0"
            }`}
          />
        )}
      </div>

      {/* Vinhetas (legibilidade do texto) */}
      <div className={`pointer-events-none absolute inset-0 bg-gradient-to-r from-black/85 via-black/35 to-transparent ${fadeWhenIdle}`} />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-background via-background/60 to-transparent" />

      {/* Conteúdo */}
      <div
        className={`absolute inset-x-0 bottom-[12%] md:bottom-[18%] z-10 ${fadeWhenIdle} ${idle ? "pointer-events-none" : ""}`}
      >
        <div className="px-4 sm:px-[4%]">
          <div className="max-w-[min(calc(100vw-5rem),40rem)]">
            <HeroLogo
              key={movie.tmdb_id}
              loading={query?.isLoading ?? true}
              logo={data?.logo ?? null}
              title={title}
            />

            <div
              className={`mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-white/85 transition-opacity duration-500 ${
                trailerPlaying ? "md:opacity-70" : ""
              }`}
            >
              {rating != null && rating > 0 && (
                <span className="inline-flex items-center gap-1 font-medium text-white">
                  <Star className="size-3.5 fill-yellow-400 text-yellow-400" />
                  {rating.toFixed(1)}
                </span>
              )}
              {year && <span>{year}</span>}
              {runtime && <span>{runtime}</span>}
              {data?.genres?.slice(0, 3).map((g) => (
                <span key={g.id} className="hidden sm:inline text-white/70">
                  {g.name}
                </span>
              ))}
            </div>

            {data?.overview && (
              <p
                className={`hidden md:block mt-3 text-base leading-relaxed text-white/85 drop-shadow transition-all duration-700 ${
                  trailerPlaying ? "line-clamp-1 opacity-0" : "line-clamp-3"
                }`}
              >
                {data.overview}
              </p>
            )}

            <div className="mt-5 flex items-center gap-3">
              <Button
                size="lg"
                className="h-11 bg-white px-6 text-base font-semibold text-black hover:bg-white/85"
                asChild
              >
                <a
                  href={`${JELLYFIN_URL}/web/index.html#!/details?id=${movie.jellyfin_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Play className="size-5 fill-current" />
                  Assistir
                </a>
              </Button>
              <Button
                size="lg"
                variant="secondary"
                className="h-11 bg-white/20 px-6 text-base font-semibold text-white backdrop-blur-sm hover:bg-white/30"
                asChild
              >
                <Link to="/movie/$movieId" params={{ movieId: movie.tmdb_id }}>
                  <Info className="size-5" />
                  Mais informações
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Controles (som e setas) também somem com o mouse parado */}
      <div className={`${fadeWhenIdle} ${idle ? "pointer-events-none [&_button]:!pointer-events-none" : ""}`}>
        {/* Som do trailer */}
        {trailerPlaying && (
          <button
            type="button"
            ref={muteButtonRef}
            onClick={toggleMute}
            aria-label={muted ? "Ativar som do trailer" : "Desativar som do trailer"}
            className="absolute right-4 bottom-[12%] sm:right-[4%] md:bottom-[18%] z-20 flex size-10 md:size-11 items-center justify-center rounded-full border border-white/60 bg-black/30 text-white backdrop-blur-sm transition hover:bg-white/20"
          >
            {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
          </button>
        )}

        {/* Setas */}
        {count > 1 && (
          <>
            <button
              type="button"
              aria-label="Filme anterior"
              onClick={() => goTo("prev")}
              className="pointer-events-none absolute left-0 top-[38%] z-20 hidden md:flex h-28 w-14 -translate-y-1/2 items-center justify-center rounded-md bg-gradient-to-r from-black/40 to-transparent text-white opacity-0 transition-opacity group-hover/hero:pointer-events-auto group-hover/hero:opacity-100 group-focus-within/hero:pointer-events-auto group-focus-within/hero:opacity-100"
            >
              <ChevronLeft className="size-9" />
            </button>
            <button
              type="button"
              aria-label="Próximo filme"
              onClick={() => goTo("next")}
              className="pointer-events-none absolute right-0 top-[38%] z-20 hidden md:flex h-28 w-14 -translate-y-1/2 items-center justify-center rounded-md bg-gradient-to-l from-black/40 to-transparent text-white opacity-0 transition-opacity group-hover/hero:pointer-events-auto group-hover/hero:opacity-100 group-focus-within/hero:pointer-events-auto group-focus-within/hero:opacity-100"
            >
              <ChevronRight className="size-9" />
            </button>
          </>
        )}
      </div>

      {/* Indicadores */}
      {count > 1 && (
        <div className={`absolute inset-x-0 bottom-4 z-20 flex justify-center ${fadeWhenIdle}`}>
          {movies.map((m, i) => (
            <button
              key={m.tmdb_id}
              type="button"
              aria-label={`Ir para ${queries[i]?.data?.title ?? m.title}`}
              aria-current={i === current}
              onClick={() => setCurrent(i)}
              className="group/dot flex h-6 items-center px-1"
            >
              <span
                className={`block h-1 rounded-full transition-all duration-300 ${
                  i === current
                    ? "w-8 bg-white"
                    : "w-3 bg-white/35 group-hover/dot:bg-white/70"
                }`}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Logo do título com tamanho proporcional ao formato:
 * logos largas usam a largura máxima, logos altas usam a altura máxima.
 * Enquanto carrega, reserva o espaço (nada de texto piscando antes da logo).
 */
function HeroLogo({
  loading,
  logo,
  title,
}: {
  loading: boolean;
  logo: TmdbLogo | null;
  title: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const maxW = "min(78vw, 32rem)";
  const maxH = "clamp(5rem, 12vw, 10.5rem)";

  if (loading) {
    return <div aria-hidden style={{ height: maxH }} />;
  }

  if (logo && !failed) {
    const ar = logo.aspect_ratio || 3;
    return (
      <div className="flex items-end" style={{ height: maxH }}>
        <img
          src={`${IMAGE_BASE}/w500${logo.file_path}`}
          srcSet={`${IMAGE_BASE}/w500${logo.file_path} 500w, ${IMAGE_BASE}/original${logo.file_path} 1500w`}
          sizes="(min-width: 768px) 32rem, 78vw"
          alt={title}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          style={{ width: `min(${maxW}, calc(${maxH} * ${ar}))`, aspectRatio: ar }}
          className={`max-h-full object-contain object-left-bottom drop-shadow-[0_2px_12px_rgba(0,0,0,0.6)] transition-opacity duration-500 ${
            loaded ? "opacity-100" : "opacity-0"
          }`}
        />
      </div>
    );
  }

  return (
    <h2 className="font-heading text-4xl sm:text-5xl md:text-6xl font-bold leading-tight tracking-tight text-white drop-shadow-lg line-clamp-2 animate-in fade-in duration-500">
      {title}
    </h2>
  );
}
