import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Play, Search, Star, Users, X } from "lucide-react";
import { Input } from "@/shared/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/ui/select";
import { posterUrl } from "@/shared/api/tmdb/client";
import { useLibrary, type LibraryItem } from "@/features/library";
import { t } from "@/shared/i18n";
import { PickTonight } from "./pick-tonight";
import { claimHero } from "@/shared/lib/view-transition";

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL;
const IMAGE_BASE = import.meta.env.VITE_TMDB_IMAGE_BASE;
const WEEK = 7 * 24 * 60 * 60 * 1000;

type Sort = "recent" | "rating" | "az" | "year" | "popular";

function playUrl(i: LibraryItem) {
  return `${JELLYFIN_URL}/web/index.html#!/details?id=${i.jellyfin_id}`;
}

function detailsLink(i: LibraryItem) {
  return i.media_type === "tv"
    ? ({ to: "/tv/$tvId", params: { tvId: String(i.tmdb_id) } } as const)
    : ({ to: "/movie/$movieId", params: { movieId: String(i.tmdb_id) } } as const);
}

function length(i: LibraryItem) {
  if (i.media_type === "tv")
    return i.seasons ? (i.seasons === 1 ? t("1 temporada") : t("{n} temporadas", { n: i.seasons })) : "";
  if (!i.runtime_min) return "";
  const h = Math.floor(i.runtime_min / 60);
  const m = i.runtime_min % 60;
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m}min`;
}

function arrivedLabel(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days < 1) return t("chegou hoje");
  if (days === 1) return t("chegou ontem");
  return t("chegou há {n} dias", { n: days });
}

/** Quem já viu: prova social pra puxar curiosidade. */
function ViewersLabel({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
      <Users className="size-3" aria-hidden />
      {n === 1 ? t("1 da galera viu") : t("{n} da galera viram", { n })}
    </span>
  );
}

export function LibraryDashboard() {
  const { data, isLoading } = useLibrary();
  const items = data ?? [];
  const [collection, setCollection] = useState<string>("all");
  const [genre, setGenre] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("recent");
  const [query, setQuery] = useState("");

  const collections = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of items) m.set(i.collection, (m.get(i.collection) ?? 0) + 1);
    // Ordem fixa conhecida; o resto em seguida
    const order = ["Filmes", "Séries", "Animes", "Animações"];
    return [...m.entries()].sort((a, b) => {
      const ia = order.indexOf(a[0]);
      const ib = order.indexOf(b[0]);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, [items]);

  const inCollection = useMemo(
    () => (collection === "all" ? items : items.filter((i) => i.collection === collection)),
    [items, collection],
  );

  const genres = useMemo(() => {
    const m = new Map<string, number>();
    for (const i of inCollection) for (const g of i.genres) m.set(g, (m.get(g) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([g]) => g);
  }, [inCollection]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = inCollection.filter(
      (i) => (!genre || i.genres.includes(genre)) && (!q || i.title.toLowerCase().includes(q)),
    );
    const by: Record<Sort, (a: LibraryItem, b: LibraryItem) => number> = {
      recent: (a, b) => b.added_at.localeCompare(a.added_at),
      rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
      az: (a, b) => a.title.localeCompare(b.title, "pt-BR"),
      year: (a, b) => (b.year ?? 0) - (a.year ?? 0),
      popular: (a, b) => b.viewers - a.viewers || b.added_at.localeCompare(a.added_at),
    };
    return [...list].sort(by[sort]);
  }, [inCollection, genre, query, sort]);

  const recent = items.slice(0, 8);
  const nMovies = items.filter((i) => i.media_type === "movie").length;
  const nTv = items.length - nMovies;
  const filtering = genre || query.trim();

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">{t("Catálogo")}</h1>
          {!isLoading && (
            <p className="mt-1 text-muted-foreground">
              {t("{f} filmes e {s} séries prontos pra assistir agora", { f: nMovies, s: nTv })}
            </p>
          )}
        </div>
        {items.length > 0 && <PickTonight items={items} />}
      </header>

      {/* Chegou agora */}
      {recent.length > 0 && (
        <section aria-label={t("Chegou agora")}>
          <h2 className="mb-3 text-lg font-semibold">{t("Chegou agora")}</h2>
          <div className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 sm:-mx-[4vw] sm:scroll-px-[4vw] sm:gap-4 sm:px-[4vw]">
            {recent.map((i) => (
              <article
                key={i.jellyfin_id}
                className="group relative aspect-video w-72 shrink-0 snap-start overflow-hidden rounded-2xl border border-white/10 bg-muted sm:w-96"
              >
                {i.tmdb_id != null ? (
                  <Link {...detailsLink(i)} className="absolute inset-0" aria-label={i.title} />
                ) : null}
                <img
                  src={i.backdrop_path ? `${IMAGE_BASE}/w780${i.backdrop_path}` : posterUrl(i.poster_path, "w500")}
                  alt=""
                  loading="lazy"
                  className="pointer-events-none size-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-white/70">
                      {arrivedLabel(i.added_at)}
                    </p>
                    <p className="truncate font-heading text-lg font-bold text-white">{i.title}</p>
                    <p className="text-xs text-white/70">
                      {[i.year, i.genres.slice(0, 2).join(", "), length(i)].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  {JELLYFIN_URL && (
                    <a
                      href={playUrl(i)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-sm font-semibold text-black transition-transform hover:scale-105"
                    >
                      <Play className="size-3.5 fill-current" />
                      {t("Assistir")}
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Filtros */}
      <section className="space-y-4">
        <div className="sticky top-[calc(4rem+var(--safe-top))] z-30 -mx-4 space-y-3 border-b border-white/5 bg-background/90 px-4 py-3 backdrop-blur-md sm:mx-0 sm:rounded-2xl sm:border sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <div role="tablist" className="scrollbar-none flex gap-1 overflow-x-auto">
              {[["all", t("Tudo"), items.length] as const, ...collections.map(([c, n]) => [c, t(c), n] as const)].map(
                ([key, label, n]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={collection === key}
                    onClick={() => {
                      setCollection(key);
                      setGenre(null);
                    }}
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      collection === key ? "bg-white text-black" : "text-muted-foreground hover:bg-white/10 hover:text-foreground"
                    }`}
                  >
                    {label} <span className="tabular-nums opacity-60">{n}</span>
                  </button>
                ),
              )}
            </div>
            <div className="ml-auto flex w-full items-center gap-2 sm:w-auto">
              <div className="relative flex-1 sm:w-56 sm:flex-none">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("Buscar título")}
                  className="h-9 rounded-full pl-9"
                />
              </div>
              <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
                <SelectTrigger className="h-9 w-auto shrink-0 gap-2 rounded-full sm:w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">{t("Recém-chegados")}</SelectItem>
                  <SelectItem value="popular">{t("Mais vistos da galera")}</SelectItem>
                  <SelectItem value="rating">{t("Melhor nota")}</SelectItem>
                  <SelectItem value="year">{t("Mais novos")}</SelectItem>
                  <SelectItem value="az">{t("A–Z")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {genres.length > 1 && (
            <div className="scrollbar-none flex gap-1.5 overflow-x-auto">
              {genres.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenre(genre === g ? null : g)}
                  aria-pressed={genre === g}
                  className={`shrink-0 rounded-full border px-3 py-1 text-xs transition-colors ${
                    genre === g
                      ? "border-white bg-white/15 text-foreground"
                      : "border-white/10 text-muted-foreground hover:border-white/30 hover:text-foreground"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}
        </div>

        {filtering && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            {shown.length === 1 ? t("1 título") : t("{n} títulos", { n: shown.length })}
            <button
              type="button"
              onClick={() => {
                setGenre(null);
                setQuery("");
              }}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 hover:bg-white/10 hover:text-foreground"
            >
              <X className="size-3.5" />
              {t("Limpar filtros")}
            </button>
          </div>
        )}

        {/* Grade */}
        <div className="grid grid-cols-3 gap-x-3 gap-y-6 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
          {isLoading &&
            Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-muted" />
            ))}
          {shown.map((i) => (
            <PosterCard key={i.jellyfin_id} item={i} />
          ))}
        </div>

        {!isLoading && shown.length === 0 && (
          <p className="py-16 text-center text-muted-foreground">{t("Nada encontrado com esses filtros.")}</p>
        )}
      </section>
    </div>
  );
}

function PosterCard({ item: i }: { item: LibraryItem }) {
  const isNew = Date.now() - new Date(i.added_at).getTime() < WEEK;
  // Link do pôster cobre o card; o botão Assistir fica por cima (sem <a> dentro de <a>)
  const cover =
    i.tmdb_id != null ? (
      <Link
        {...detailsLink(i)}
        className="absolute inset-0 z-10"
        aria-label={i.title}
        onClick={(e) => {
          if (e.button === 0 && !e.metaKey && !e.ctrlKey) claimHero(e.currentTarget.parentElement?.querySelector("img"));
        }}
      />
    ) : (
      <a href={playUrl(i)} target="_blank" rel="noopener noreferrer" className="absolute inset-0 z-10" aria-label={i.title} />
    );

  return (
    <div className="min-w-0">
      <div className="group relative aspect-[2/3] overflow-hidden rounded-xl bg-muted ring-1 ring-white/10">
        <img
          src={posterUrl(i.poster_path, "w342")}
          alt=""
          loading="lazy"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        {cover}
        {isNew && (
          <span className="pointer-events-none absolute left-2 top-2 z-20 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-black">
            {t("Novo")}
          </span>
        )}
        {i.rating != null && i.rating > 0 && (
          <span className="pointer-events-none absolute right-2 top-2 z-20 inline-flex items-center gap-0.5 rounded-full bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur">
            <Star className="size-3 fill-yellow-400 text-yellow-400" />
            {i.rating.toFixed(1)}
          </span>
        )}
        {JELLYFIN_URL && (
          <div className="pointer-events-none absolute inset-0 z-20 hidden items-end bg-gradient-to-t from-black/90 via-black/30 to-transparent p-3 opacity-0 transition-opacity group-hover:opacity-100 md:flex">
            <a
              href={playUrl(i)}
              target="_blank"
              rel="noopener noreferrer"
              className="pointer-events-auto inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white py-2 text-sm font-semibold text-black transition-transform hover:scale-[1.03]"
            >
              <Play className="size-3.5 fill-current" />
              {t("Assistir")}
            </a>
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-sm font-medium" title={i.title}>
        {i.title}
      </p>
      <p className="truncate text-xs text-muted-foreground">
        {[i.year, length(i)].filter(Boolean).join(" · ")}
      </p>
      <ViewersLabel n={i.viewers} />
    </div>
  );
}
