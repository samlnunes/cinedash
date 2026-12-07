import { Play } from "lucide-react";
import { useContinueWatching, type ContinueItem } from "@/features/library";
import { posterUrl } from "@/shared/api/tmdb/client";
import { t } from "@/shared/i18n";
import { CARD_WIDTH, Rail, RowTitle } from "./title-rows";

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL;

function leftLabel(i: ContinueItem) {
  if (i.kind === "next") return t("Próximo episódio");
  if (i.left_min < 1) return t("Quase no fim");
  if (i.left_min < 60) return t("Faltam {n} min", { n: i.left_min });
  const h = Math.floor(i.left_min / 60);
  const m = i.left_min % 60;
  return t("Faltam {h}h{m}", { h, m: String(m).padStart(2, "0") });
}

/** Fileira "Continuar assistindo": o que a pessoa parou no meio e o próximo episódio das séries. */
export function ContinueRow() {
  const { data } = useContinueWatching();
  if (!JELLYFIN_URL || !data?.length) return null;
  return (
    <section className="space-y-2">
      <RowTitle>{t("Continuar assistindo")}</RowTitle>
      <Rail>
        {data.map((i) => (
          <ContinueCard key={i.jellyfin_id} item={i} />
        ))}
      </Rail>
    </section>
  );
}

function ContinueCard({ item: i }: { item: ContinueItem }) {
  // Imagem do próprio Jellyfin; se faltar, o fundo do TMDB
  const img = `${JELLYFIN_URL}${i.image}`;
  const fallback = i.backdrop_path ? posterUrl(i.backdrop_path, "w780") : undefined;
  return (
    <a
      href={`${JELLYFIN_URL}/web/index.html#!/details?id=${i.jellyfin_id}`}
      target="_blank"
      rel="noopener noreferrer"
      className={`group/cw relative block shrink-0 snap-start ${CARD_WIDTH}`}
    >
      <div className="relative aspect-video overflow-hidden rounded-md bg-muted">
        <img
          src={img}
          alt=""
          loading="lazy"
          onError={(e) => {
            if (fallback && e.currentTarget.src !== fallback) e.currentTarget.src = fallback;
          }}
          className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover/cw:scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
        <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity group-hover/cw:opacity-100">
          <span className="flex size-12 items-center justify-center rounded-full border border-white/60 bg-black/50 backdrop-blur-sm">
            <Play className="ml-0.5 size-5 fill-white text-white" />
          </span>
        </span>
        <div className="absolute inset-x-0 bottom-0 p-3 pb-3.5">
          <p className="truncate text-sm font-semibold text-white">{i.title}</p>
          <p className="truncate text-xs text-white/70">
            {i.subtitle ? `${i.subtitle} · ` : ""}
            {leftLabel(i)}
          </p>
        </div>
        {i.kind === "resume" && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
            <div className="h-full bg-red-600" style={{ width: `${Math.max(3, i.progress)}%` }} />
          </div>
        )}
      </div>
    </a>
  );
}
