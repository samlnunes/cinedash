import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Clapperboard, Heart, MessageCircle, Share2, Sparkles, Star, Users } from "lucide-react";
import { useYearReview, type ReviewPoster } from "@/features/library";
import { posterUrl } from "@/shared/api/tmdb/client";
import { Button } from "@/shared/ui/button";
import { t, uiLocale } from "@/shared/i18n";

/** Ano da retrospectiva: dezembro e janeiro mostram o ano que está acabando/acabou. */
export function reviewYear(d = new Date()) {
  return d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear();
}

function monthName(mm: string, style: "long" | "short" = "long") {
  return new Date(2026, Number(mm) - 1, 1).toLocaleDateString(uiLocale(), { month: style });
}

/** Aparece quando entra na tela (uma vez). */
function useReveal<T extends Element>() {
  const ref = useRef<T>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), io.disconnect()), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return { ref, shown };
}

function CountUp({ to, run }: { to: number; run: boolean }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!run) return;
    const start = performance.now();
    const dur = 1200;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      setN(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, run]);
  return <>{n.toLocaleString(uiLocale())}</>;
}

/** Uma "tela" da retrospectiva, com fundo em degradê próprio. */
function Slide({ glow, className = "py-20", children }: { glow: string; className?: string; children: (shown: boolean) => ReactNode }) {
  const { ref, shown } = useReveal<HTMLElement>();
  return (
    <section
      ref={ref}
      className={`relative left-1/2 -ml-[50vw] flex min-h-[85svh] w-screen items-center overflow-hidden px-4 sm:px-[4%] ${className}`}
    >
      <div className={`pointer-events-none absolute inset-0 opacity-60 ${glow}`} />
      <div
        className={`relative mx-auto w-full max-w-5xl transition-all duration-1000 ${
          shown ? "translate-y-0 opacity-100" : "translate-y-10 opacity-0"
        }`}
      >
        {children(shown)}
      </div>
    </section>
  );
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="mb-3 text-xs font-bold uppercase tracking-[0.25em] text-white/60">{children}</p>;
}

function Big({ children }: { children: ReactNode }) {
  return <h2 className="font-heading text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl md:text-7xl">{children}</h2>;
}

function PosterLink({ p, className = "" }: { p: ReviewPoster; className?: string }) {
  const img = (
    <img
      src={posterUrl(p.poster_path, "w342")}
      alt={p.title}
      loading="lazy"
      className={`aspect-[2/3] w-full rounded-lg object-cover shadow-2xl shadow-black/60 ring-1 ring-white/10 ${className}`}
    />
  );
  if (p.tmdb_id == null) return img;
  return p.media_type === "tv" ? (
    <Link to="/tv/$tvId" params={{ tvId: String(p.tmdb_id) }}>{img}</Link>
  ) : (
    <Link to="/movie/$movieId" params={{ movieId: String(p.tmdb_id) }}>{img}</Link>
  );
}

function Stat({ value, label, run }: { value: number; label: string; run: boolean }) {
  return (
    <div>
      <p className="font-heading text-3xl font-bold tabular-nums sm:text-5xl">
        <CountUp to={value} run={run} />
      </p>
      <p className="mt-1 text-sm text-white/60">{label}</p>
    </div>
  );
}

export function YearReview() {
  const year = reviewYear();
  const { data, isLoading } = useYearReview(year);
  const g = data?.group;
  const me = data?.me;

  const share = async () => {
    const url = `${window.location.origin}/retrospectiva`;
    const text = t("O {year} da galera no CineDash", { year });
    if (navigator.share) await navigator.share({ title: text, url }).catch(() => {});
    else await navigator.clipboard.writeText(url);
  };

  if (isLoading) return <div className="h-[70svh] animate-pulse rounded-2xl bg-muted" />;
  if (!g)
    return (
      <p className="py-32 text-center text-muted-foreground">{t("A retrospectiva ainda está sendo preparada. Volte amanhã.")}</p>
    );

  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
  const maxMonth = Math.max(1, ...Object.values(g.arrivals.by_month));
  const bestMonth = Object.entries(g.arrivals.by_month).sort((a, b) => b[1] - a[1])[0]?.[0];

  return (
    <div className="-mt-[var(--page-top)] -mb-[calc(6rem+env(safe-area-inset-bottom))] text-white md:-mb-10">
      {/* Abertura */}
      <Slide className="min-h-[100svh] pb-20 pt-[calc(var(--page-top)+2rem)]" glow="bg-[radial-gradient(ellipse_at_top,_#7c3aed_0%,_transparent_60%),radial-gradient(ellipse_at_bottom_right,_#db2777_0%,_transparent_55%)]">
        {() => (
          <div className="text-center">
            <Kicker>{t("Retrospectiva")}</Kicker>
            <h1 className="font-heading text-[22vw] font-black leading-none tracking-tighter sm:text-[12rem]">{year}</h1>
            <p className="mx-auto mt-6 max-w-xl text-lg text-white/75 sm:text-xl">
              {t("O ano da galera no servidor: o que chegou, o que todo mundo viu e quem mais movimentou o feed.")}
            </p>
            <p className="mt-10 text-sm text-white/50">{t("Role para começar")}</p>
          </div>
        )}
      </Slide>

      {/* O que chegou */}
      <Slide glow="bg-[radial-gradient(ellipse_at_top_left,_#0ea5e9_0%,_transparent_55%)]">
        {(shown) => (
          <div className="grid items-center gap-10 md:grid-cols-[1fr_1.1fr]">
            <div>
              <Kicker>{t("O servidor cresceu")}</Kicker>
              <Big>
                <CountUp to={g.arrivals.total} run={shown} /> {t("títulos chegaram")}
              </Big>
              <p className="mt-4 text-lg text-white/70">
                {t("{m} filmes e {s} séries novas. Hoje são {n} no catálogo.", {
                  m: g.arrivals.movies,
                  s: g.arrivals.series,
                  n: g.library_total,
                })}
              </p>
              {bestMonth && (
                <p className="mt-2 text-white/60">{t("O mês mais cheio foi {m}.", { m: monthName(bestMonth) })}</p>
              )}
              {/* Chegadas por mês */}
              <div className="mt-8 flex h-28 items-end gap-1.5">
                {months.map((m, i) => {
                  const v = g.arrivals.by_month[m] ?? 0;
                  return (
                    <div key={m} className="flex flex-1 flex-col items-center gap-1">
                      <div
                        className="w-full rounded-t bg-sky-400/80 transition-[height] duration-1000 ease-out"
                        style={{ height: shown ? `${Math.max(v ? 8 : 2, (v / maxMonth) * 96)}px` : "2px", transitionDelay: `${i * 60}ms` }}
                        title={`${monthName(m)}: ${v}`}
                      />
                      <span className="text-[10px] uppercase text-white/50">{monthName(m, "short").slice(0, 3)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2 [transform:rotate(-4deg)]">
              {g.arrivals.latest.slice(0, 8).map((p, i) => (
                <div
                  key={`${p.media_type}-${p.tmdb_id}`}
                  className={`transition-all duration-700 ${shown ? "opacity-100" : "translate-y-6 opacity-0"} ${i % 2 ? "translate-y-6" : ""}`}
                  style={{ transitionDelay: `${200 + i * 80}ms` }}
                >
                  <PosterLink p={p} />
                </div>
              ))}
            </div>
          </div>
        )}
      </Slide>

      {/* O que a galera viu */}
      <Slide glow="bg-[radial-gradient(ellipse_at_bottom_left,_#f97316_0%,_transparent_55%)]">
        {(shown) => (
          <div>
            <Kicker>{t("No sofá")}</Kicker>
            <Big>
              <CountUp to={g.watch.hours} run={shown} /> {t("horas de tela")}
            </Big>
            <p className="mt-4 max-w-2xl text-lg text-white/70">
              {t("Foi o que {p} pessoas da galera assistiram no servidor este ano.", { p: g.watch.people })}
            </p>
            <div className="mt-10 grid grid-cols-3 gap-6 sm:max-w-xl">
              <Stat value={g.watch.movies} label={t("filmes")} run={shown} />
              <Stat value={g.watch.episodes} label={t("episódios")} run={shown} />
              <Stat value={g.watch.titles} label={t("títulos diferentes")} run={shown} />
            </div>
            {g.most_watched.length > 0 && (
              <>
                <p className="mb-4 mt-14 text-sm font-semibold uppercase tracking-wider text-white/60">{t("Os mais vistos")}</p>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
                  {g.most_watched.map((p, i) => (
                    <div key={`${p.media_type}-${p.tmdb_id}`} className="relative">
                      <span className="absolute -left-2 -top-3 z-10 font-heading text-4xl font-black text-white drop-shadow-[0_2px_8px_rgba(0,0,0,.8)]">
                        {i + 1}
                      </span>
                      <PosterLink p={p} />
                      <p className="mt-2 flex items-center gap-1 text-xs text-white/60">
                        <Users className="size-3" />
                        {p.viewers === 1 ? t("1 pessoa") : t("{n} pessoas", { n: p.viewers })}
                      </p>
                    </div>
                  ))}
                </div>
              </>
            )}
            {g.top_genres.length > 0 && (
              <p className="mt-10 text-white/70">
                {t("Gêneros do ano:")}{" "}
                {g.top_genres.map((x, i) => (
                  <span key={x} className="mr-2 inline-block rounded-full border border-white/20 px-3 py-1 text-sm text-white" style={{ opacity: 1 - i * 0.12 }}>
                    {x}
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
      </Slide>

      {/* Pedidos e feed */}
      <Slide glow="bg-[radial-gradient(ellipse_at_top_right,_#10b981_0%,_transparent_55%)]">
        {(shown) => (
          <div className="grid gap-14 md:grid-cols-2">
            <div>
              <Kicker>{t("Pedidos")}</Kicker>
              <Big>
                <CountUp to={g.requests.total} run={shown} /> {t("pedidos")}
              </Big>
              <p className="mt-4 text-lg text-white/70">
                {t("{d} já estão no servidor.", { d: g.requests.done })}
              </p>
              {g.requests.top.length > 0 && (
                <div className="mt-8 flex gap-3">
                  {g.requests.top.map((p) => (
                    <div key={`${p.media_type}-${p.tmdb_id}`} className="w-24 sm:w-28">
                      <PosterLink p={p} />
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <Kicker>{t("No feed")}</Kicker>
              <div className="grid grid-cols-3 gap-4">
                <Stat value={g.feed.posts} label={t("opiniões")} run={shown} />
                <Stat value={g.feed.comments} label={t("comentários")} run={shown} />
                <Stat value={g.feed.reactions} label={t("reações")} run={shown} />
              </div>
              {g.feed.top_post && (
                <div className="mt-8 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur">
                  <div className="w-16 shrink-0">
                    <PosterLink p={g.feed.top_post} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-wider text-white/50">{t("Post mais reagido")}</p>
                    <p className="truncate font-semibold">{g.feed.top_post.title}</p>
                    <p className="flex items-center gap-1 text-sm text-white/60">
                      <Heart className="size-3.5" />
                      {t("{n} reações · por {a}", { n: g.feed.top_post.reactions, a: g.feed.top_post.author ?? "" })}
                    </p>
                  </div>
                </div>
              )}
              {g.most_active.length > 0 && (
                <div className="mt-6">
                  <p className="mb-2 text-xs uppercase tracking-wider text-white/50">{t("Quem mais movimentou")}</p>
                  <ol className="space-y-1.5">
                    {g.most_active.map((p, i) => (
                      <li key={p.name} className="flex items-center gap-3">
                        <span className="font-heading text-xl font-bold text-white/40">{i + 1}</span>
                        <span className="font-medium">{p.name}</span>
                        <span className="text-sm text-white/50">
                          <MessageCircle className="mr-1 inline size-3.5" />
                          {p.count}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          </div>
        )}
      </Slide>

      {/* Pessoal */}
      {me && (
        <Slide glow="bg-[radial-gradient(ellipse_at_center,_#e11d48_0%,_transparent_60%)]">
          {(shown) => (
            <div>
              <Kicker>{t("E você, {name}?", { name: me.name })}</Kicker>
              {me.hours > 0 ? (
                <Big>
                  <CountUp to={me.hours} run={shown} /> {me.hours === 1 ? t("hora") : t("horas")} {t("no servidor")}
                </Big>
              ) : (
                <Big>{t("Seu ano no CineDash")}</Big>
              )}
              <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-4">
                {me.movies + me.episodes > 0 && (
                  <Stat value={me.movies + me.episodes} label={t("filmes e episódios")} run={shown} />
                )}
                {me.requests > 0 && <Stat value={me.requests} label={t("pedidos feitos")} run={shown} />}
                {me.ratings > 0 && <Stat value={me.ratings} label={t("notas dadas")} run={shown} />}
                {me.posts + me.comments > 0 && (
                  <Stat value={me.posts + me.comments} label={t("posts e comentários")} run={shown} />
                )}
                {me.reactions_received > 0 && (
                  <Stat value={me.reactions_received} label={t("reações recebidas")} run={shown} />
                )}
              </div>
              <div className="mt-10 flex flex-wrap gap-3">
                {me.top_genre && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2">
                    <Clapperboard className="size-4" />
                    {t("Seu gênero: {g}", { g: me.top_genre })}
                  </span>
                )}
                {me.busiest_month && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2">
                    <Sparkles className="size-4" />
                    {t("Mês mais animado: {m}", { m: monthName(me.busiest_month) })}
                  </span>
                )}
                {me.avg_rating != null && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2">
                    <Star className="size-4 fill-yellow-400 text-yellow-400" />
                    {t("Nota média: {n}", { n: me.avg_rating.toFixed(1) })}
                  </span>
                )}
              </div>
              {me.titles.length > 0 && (
                <div className="mt-10 grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {me.titles.map((p) => (
                    <PosterLink key={`${p.media_type}-${p.tmdb_id}`} p={p} />
                  ))}
                </div>
              )}
              {me.match && (
                <div className="mt-12 rounded-3xl border border-white/15 bg-white/5 p-6 text-center backdrop-blur sm:p-8">
                  <p className="text-sm uppercase tracking-wider text-white/60">{t("Seu par de sofá")}</p>
                  <p className="mt-2 font-heading text-3xl font-bold sm:text-4xl">{me.match.name}</p>
                  <p className="mt-1 text-white/70">
                    {me.match.pct >= 20
                      ? t("{p}% de gosto em comum", { p: me.match.pct })
                      : t("Quem tem o gosto mais parecido com o seu na galera")}
                  </p>
                </div>
              )}
            </div>
          )}
        </Slide>
      )}

      {/* Fim */}
      <Slide className="pt-20 pb-[calc(11rem+env(safe-area-inset-bottom))] md:pb-24" glow="bg-[radial-gradient(ellipse_at_bottom,_#7c3aed_0%,_transparent_60%)]">
        {() => (
          <div className="text-center">
            <Big>{t("Que venha {y}.", { y: year + 1 })}</Big>
            <p className="mx-auto mt-4 max-w-lg text-lg text-white/70">
              {t("Chama a galera pra ver também e já deixa o próximo pedido feito.")}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button onClick={share} className="rounded-full bg-white text-black hover:bg-white/90">
                <Share2 className="size-4" />
                {t("Compartilhar")}
              </Button>
              <Button asChild variant="secondary" className="rounded-full">
                <Link to="/library">
                  {t("Ver o catálogo")}
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        )}
      </Slide>
    </div>
  );
}

/** Chamada no Início em dezembro e janeiro. */
export function YearReviewBanner() {
  const now = new Date();
  if (now.getMonth() !== 11 && now.getMonth() !== 0) return null;
  const year = reviewYear(now);
  return (
    <Link
      to="/retrospectiva"
      className="group relative flex items-center justify-between gap-4 overflow-hidden rounded-2xl border border-white/10 bg-[linear-gradient(110deg,#4c1d95,#be185d_55%,#ea580c)] p-5 text-white sm:p-6"
    >
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-white/70">{t("Retrospectiva")}</p>
        <p className="font-heading text-2xl font-bold sm:text-3xl">{t("O {year} da galera", { year })}</p>
        <p className="text-sm text-white/80">{t("O que chegou, o que todo mundo viu e o seu ano no servidor.")}</p>
      </div>
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white text-black transition-transform group-hover:translate-x-1">
        <ArrowRight className="size-5" />
      </span>
    </Link>
  );
}
