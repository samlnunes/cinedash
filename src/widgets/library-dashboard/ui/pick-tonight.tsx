import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Dices, Play, RefreshCw, Star } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { posterUrl } from "@/shared/api/tmdb/client";
import type { LibraryItem } from "@/features/library";
import { t } from "@/shared/i18n";

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL;

type Time = "any" | "short" | "medium" | "episode";
type Mood = "any" | "light" | "tense" | "epic" | "deep" | "couple";

const TIMES: { id: Time; label: string }[] = [
  { id: "any", label: t("Tanto faz") },
  { id: "short", label: t("Até 1h40") },
  { id: "medium", label: t("Até 2h15") },
  { id: "episode", label: t("Só um episódio") },
];

const MOODS: { id: Mood; label: string; genres: string[] }[] = [
  { id: "any", label: t("Qualquer clima"), genres: [] },
  { id: "light", label: t("Algo leve"), genres: ["Comédia", "Animação", "Família", "Musical"] },
  { id: "tense", label: t("Tensão"), genres: ["Suspense", "Terror", "Crime", "Mistério"] },
  { id: "epic", label: t("Aventura"), genres: ["Ação", "Aventura", "Ficção científica", "Fantasia"] },
  { id: "deep", label: t("Pra pensar"), genres: ["Drama", "História", "Documentário"] },
  { id: "couple", label: t("Pra ver a dois"), genres: ["Romance", "Comédia", "Drama"] },
];

function fits(i: LibraryItem, time: Time, mood: Mood) {
  if (time === "episode" && i.media_type !== "tv") return false;
  if ((time === "short" || time === "medium") && (i.media_type !== "movie" || !i.runtime_min)) return false;
  if (time === "short" && i.runtime_min! > 100) return false;
  if (time === "medium" && i.runtime_min! > 135) return false;
  const g = MOODS.find((m) => m.id === mood)!.genres;
  return !g.length || i.genres.some((x) => g.includes(x));
}

/** Sorteia 3 títulos, com mais chance para os de nota alta e os que pouca gente da galera viu. */
function draw(pool: LibraryItem[], n = 3) {
  const left = [...pool];
  const out: LibraryItem[] = [];
  while (out.length < n && left.length) {
    const w = left.map((i) => Math.max(0.5, (i.rating ?? 6) - 4) / (1 + i.viewers * 0.5));
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    let k = 0;
    while (k < w.length - 1 && (r -= w[k]) > 0) k++;
    out.push(left.splice(k, 1)[0]);
  }
  return out;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
        active ? "border-white bg-white text-black" : "border-white/15 text-muted-foreground hover:border-white/40 hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

export function PickTonight({ items }: { items: LibraryItem[] }) {
  const [open, setOpen] = useState(false);
  const [time, setTime] = useState<Time>("any");
  const [mood, setMood] = useState<Mood>("any");
  const [seed, setSeed] = useState(0);

  const pool = useMemo(() => items.filter((i) => fits(i, time, mood)), [items, time, mood]);
  // seed força um novo sorteio sem mudar os filtros
  const picks = useMemo(() => draw(pool), [pool, seed]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Button onClick={() => setOpen(true)} className="rounded-full" variant="secondary">
        <Dices className="size-4" />
        {t("O que assistir hoje?")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading text-xl">{t("O que assistir hoje?")}</DialogTitle>
            <DialogDescription>{t("Escolha quanto tempo você tem e o clima. A gente sorteia três do servidor.")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {TIMES.map((x) => (
                <Chip key={x.id} active={time === x.id} onClick={() => setTime(x.id)}>
                  {x.label}
                </Chip>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {MOODS.map((x) => (
                <Chip key={x.id} active={mood === x.id} onClick={() => setMood(x.id)}>
                  {x.label}
                </Chip>
              ))}
            </div>
          </div>

          {picks.length === 0 ? (
            <p className="py-10 text-center text-muted-foreground">{t("Nada no servidor com essa combinação. Tente outro clima.")}</p>
          ) : (
            <div key={seed} className="grid grid-cols-3 gap-3 pt-2">
              {picks.map((i, n) => (
                <div
                  key={i.jellyfin_id}
                  className="animate-in fade-in zoom-in-95 fill-mode-both duration-500"
                  style={{ animationDelay: `${n * 120}ms` }}
                >
                  <div className="group relative aspect-[2/3] overflow-hidden rounded-xl bg-muted ring-1 ring-white/10">
                    <img src={posterUrl(i.poster_path, "w342")} alt="" className="size-full object-cover" />
                    {i.tmdb_id != null && (
                      <Link
                        to={i.media_type === "tv" ? "/tv/$tvId" : "/movie/$movieId"}
                        params={i.media_type === "tv" ? { tvId: String(i.tmdb_id) } : { movieId: String(i.tmdb_id) }}
                        onClick={() => setOpen(false)}
                        className="absolute inset-0"
                        aria-label={i.title}
                      />
                    )}
                    {i.rating != null && i.rating > 0 && (
                      <span className="pointer-events-none absolute right-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        <Star className="size-3 fill-yellow-400 text-yellow-400" />
                        {i.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  <p className="mt-2 truncate text-sm font-medium">{i.title}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[i.year, i.genres.slice(0, 2).join(", ")].filter(Boolean).join(" · ")}
                  </p>
                  {JELLYFIN_URL && (
                    <a
                      href={`${JELLYFIN_URL}/web/index.html#!/details?id=${i.jellyfin_id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white py-1.5 text-sm font-semibold text-black transition-transform hover:scale-[1.03]"
                    >
                      <Play className="size-3.5 fill-current" />
                      {t("Assistir")}
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}

          {pool.length > 3 && (
            <div className="flex justify-center">
              <Button variant="ghost" className="rounded-full" onClick={() => setSeed((s) => s + 1)}>
                <RefreshCw className="size-4" />
                {t("Sortear de novo")}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
