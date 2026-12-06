import { Link } from "@tanstack/react-router";
import { CalendarDays, MessageCircle, Sparkles, Star, Tv } from "lucide-react";
import { posterUrl } from "@/shared/api/tmdb/client";
import { t, uiLocale } from "@/shared/i18n";
import { ReactionBar } from "./reaction-bar";

interface DigestItem {
  tmdb_id: number;
  media_type: string;
  title: string;
  poster_path: string | null;
  viewers?: number;
  avg?: number;
  votes?: number;
}

interface DigestLeader {
  display_name: string;
  value: number;
}

/** Formato de posts.meta para kind = 'digest' (gravado por cinedash-ops/feed_bot.py). */
export interface DigestMeta {
  from: string;
  to: string;
  added?: DigestItem[];
  top_watched?: DigestItem[];
  top_rated?: DigestItem[];
  leaders?: {
    watcher?: DigestLeader | null;
    critic?: DigestLeader | null;
    talker?: DigestLeader | null;
  };
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(uiLocale(), { day: "numeric", month: "short" });
}

function PosterRow({ items, caption }: { items: DigestItem[]; caption?: (i: DigestItem) => string }) {
  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
      {items.map((i) => (
        <Link
          key={`${i.media_type}-${i.tmdb_id}`}
          to={i.media_type === "tv" ? "/tv/$tvId" : "/movie/$movieId"}
          params={i.media_type === "tv" ? { tvId: String(i.tmdb_id) } : { movieId: String(i.tmdb_id) }}
          className="group/p w-24 shrink-0"
        >
          <img
            src={posterUrl(i.poster_path, "w185")}
            alt=""
            loading="lazy"
            className="aspect-[2/3] w-full rounded-lg object-cover ring-1 ring-white/10 transition-transform group-hover/p:scale-[1.03]"
          />
          <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-tight">{i.title}</p>
          {caption && <p className="text-[11px] text-muted-foreground">{caption(i)}</p>}
        </Link>
      ))}
    </div>
  );
}

export function DigestCard({
  post,
}: {
  post: { id: string; created_at: string; meta: DigestMeta | null };
}) {
  const m = post.meta;
  if (!m) return null;
  const leaders = [
    { label: t("Maratonista"), Icon: Tv, l: m.leaders?.watcher, unit: (n: number) => (n === 1 ? t("1 assistido") : t("{n} assistidos", { n })) },
    { label: t("Crítico"), Icon: Star, l: m.leaders?.critic, unit: (n: number) => (n === 1 ? t("1 nota") : t("{n} notas", { n })) },
    { label: t("Papo bom"), Icon: MessageCircle, l: m.leaders?.talker, unit: (n: number) => (n === 1 ? t("1 comentário") : t("{n} comentários", { n })) },
  ].filter((x) => x.l);

  return (
    <article className="overflow-hidden rounded-3xl border border-white/15 bg-gradient-to-br from-white/[0.09] via-card to-card">
      <div className="p-4 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-10 items-center justify-center rounded-full bg-white text-black">
            <Sparkles className="size-5" />
          </span>
          <div>
            <Link to="/post/$postId" params={{ postId: post.id }} className="font-heading text-lg font-bold hover:underline">
              {t("Resumo da semana")}
            </Link>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <CalendarDays className="size-3" />
              {shortDate(m.from)} – {shortDate(m.to)}
            </p>
          </div>
        </div>

        {!!m.added?.length && (
          <section className="mt-5 space-y-2">
            <h3 className="text-sm font-semibold">{t("Chegou no servidor")}</h3>
            <PosterRow items={m.added} />
          </section>
        )}

        {!!m.top_watched?.length && (
          <section className="mt-5 space-y-2">
            <h3 className="text-sm font-semibold">{t("Mais assistidos")}</h3>
            <PosterRow
              items={m.top_watched}
              caption={(i) => (i.viewers === 1 ? t("1 pessoa") : t("{n} pessoas", { n: i.viewers ?? 0 }))}
            />
          </section>
        )}

        {!!m.top_rated?.length && (
          <section className="mt-5 space-y-2">
            <h3 className="text-sm font-semibold">{t("Melhores notas")}</h3>
            <PosterRow
              items={m.top_rated}
              caption={(i) => `★ ${(i.avg ?? 0).toFixed(1)} · ${i.votes === 1 ? t("1 nota") : t("{n} notas", { n: i.votes ?? 0 })}`}
            />
          </section>
        )}

        {leaders.length > 0 && (
          <section className="mt-5 space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold">
              <Star className="size-4" />
              {t("Destaques da semana")}
            </h3>
            <div className="grid gap-2 sm:grid-cols-3">
              {leaders.map((x) => (
                <div key={x.label} className="rounded-xl bg-white/[0.05] px-3 py-2">
                  <p className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-muted-foreground">
                    <x.Icon className="size-3.5" aria-hidden /> {x.label}
                  </p>
                  <p className="truncate text-sm font-semibold">{x.l!.display_name}</p>
                  <p className="text-xs text-muted-foreground">{x.unit(x.l!.value)}</p>
                </div>
              ))}
            </div>
          </section>
        )}
        <div className="-ml-2 mt-5 border-t border-white/10 pt-3">
          <ReactionBar postId={post.id} />
        </div>
      </div>
    </article>
  );
}
