import { t } from "@/shared/i18n";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { PageHeader } from "@/shared/ui/page-header";
import { AdminTabs } from "./admin-tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import {
  useAdminRequests,
  useAdminUsers,
  useJellyseerrSync,
  useLibraryAwareRequests,
  isRequestStuck,
  RequestGroups,
  type Request,
  type Requester,
} from "@/features/requests";
import { useMovieReleases } from "@/features/release-window";

type AdminRequest = Request & { profiles?: Requester | null };

/**
 * Painel do admin: o que precisa de atenção primeiro, depois todos os
 * pedidos agrupados como na tela "Pedidos", com quem pediu cada um.
 */
export function AdminRequestsDashboard() {
  useJellyseerrSync();
  const [userId, setUserId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const { data: raw, isLoading } = useAdminRequests(undefined, undefined);
  const { data: users } = useAdminUsers(true);
  const all = useLibraryAwareRequests(raw as AdminRequest[] | undefined);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (all ?? []).filter(
      (r) => (!userId || r.user_id === userId) && (!q || r.title.toLowerCase().includes(q)),
    );
  }, [all, userId, query]);

  // Filme que ainda só está nos cinemas não está travado: só não saiu em digital.
  const releases = useMovieReleases(
    filtered.filter((r) => r.media_type === "movie" && r.status === "approved").map((r) => r.tmdb_id),
  );
  const stuck = filtered.filter(
    (r) =>
      isRequestStuck(r) &&
      !(r.media_type === "movie" && releases.get(r.tmdb_id) && releases.get(r.tmdb_id)!.phase !== "released"),
  );
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  // O mesmo título pedido por várias pessoas conta uma vez só.
  const titles = (list: Request[]) => new Set(list.map((r) => `${r.media_type ?? "movie"}:${r.tmdb_id}`)).size;
  const count = (s: Request["status"][]) => titles(filtered.filter((r) => s.includes(r.status)));
  const summary = [
    { label: t("Precisam de atenção"), value: titles(stuck), tone: stuck.length ? "text-amber-400" : "" },
    { label: t("Baixando"), value: count(["downloading"]) },
    { label: t("A caminho"), value: count(["pending", "approved"]) },
    { label: t("Disponíveis"), value: count(["done"]) },
    { label: t("Este mês"), value: filtered.filter((r) => new Date(r.created_at) >= monthStart).length },
  ];

  // Só quem já pediu algo aparece no filtro, de quem pediu mais para menos.
  const requesters = (users ?? [])
    .filter((u) => u.request_count > 0)
    .sort((a, b) => b.request_count - a.request_count);

  return (
    <div className="space-y-8">
      <AdminTabs />
      <PageHeader
        title={t("Pedidos")}
        subtitle={t("Todos os pedidos do servidor.")}
        actions={
          <label className="relative block w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Buscar pedido")}
              className="h-10 w-full rounded-full border bg-transparent pl-9 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground/40"
            />
          </label>
        }
      />

      <dl className="flex flex-wrap gap-x-10 gap-y-4">
        {summary.map((s) => (
          <div key={s.label}>
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className={`text-2xl font-semibold tabular-nums ${s.tone ?? ""}`}>
              {isLoading ? <span className="my-1 block h-6 w-8 animate-pulse rounded bg-muted" aria-hidden /> : s.value}
            </dd>
          </div>
        ))}
      </dl>

      {!users && (
        <div className="flex gap-2 overflow-hidden" aria-hidden>
          {[16, 28, 24, 30, 22].map((w, i) => (
            <div key={i} className="h-9 shrink-0 animate-pulse rounded-full bg-muted/70" style={{ width: `${w * 0.25}rem` }} />
          ))}
        </div>
      )}

      {requesters.length > 0 && (
        <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:-mx-[4vw] sm:px-[4vw]">
          <PersonChip active={!userId} onClick={() => setUserId(null)} label={t("Todos")} />
          {requesters.map((u) => (
            <PersonChip
              key={u.id}
              active={userId === u.id}
              onClick={() => setUserId(userId === u.id ? null : u.id)}
              label={u.display_name}
              count={u.request_count}
              avatar={u.avatar_url}
            />
          ))}
        </div>
      )}

      {isLoading && <ListSkeleton />}

      {!isLoading && filtered.length === 0 && (
        <p className="py-16 text-lg text-muted-foreground">{t("Nenhum pedido encontrado.")}</p>
      )}

      {filtered.length > 0 && (
        <RequestGroups
          requests={filtered}
          showRequester
          lead={{
            title: t("Precisam de atenção"),
            requests: stuck,
            note: t("Na fila há mais de 3 dias sem nada baixando — normalmente não há versão que o perfil de qualidade aceite."),
          }}
        />
      )}
    </div>
  );
}

function PersonChip({
  active,
  onClick,
  label,
  count,
  avatar,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count?: number;
  avatar?: string | null;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex shrink-0 items-center gap-2 rounded-full border py-1.5 text-sm transition-colors ${
        avatar !== undefined ? "pl-1.5 pr-3.5" : "px-4"
      } ${active ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40"}`}
    >
      {avatar !== undefined && (
        <Avatar className="size-6">
          <AvatarImage src={avatar ?? undefined} />
          <AvatarFallback className="text-[10px] text-foreground">{label[0]}</AvatarFallback>
        </Avatar>
      )}
      <span className="max-w-[10rem] truncate">{label}</span>
      {count != null && (
        <span className={`tabular-nums ${active ? "text-background/70" : "text-muted-foreground"}`}>
          {count}
        </span>
      )}
    </button>
  );
}

/** Mesmo desenho do RequestGroups: colunas com título e cards de pedido. */
function ListSkeleton() {
  return (
    <div className="grid items-start gap-x-12 gap-y-10 lg:grid-cols-2 2xl:grid-cols-3" aria-hidden>
      {[3, 4, 2].map((rows, g) => (
        <section key={g} className={`min-w-0 ${g === 2 ? "hidden 2xl:block" : ""}`}>
          <div className="flex items-baseline gap-2 border-b pb-2.5">
            <div className="h-6 w-36 animate-pulse rounded bg-muted" />
            <div className="h-4 w-4 animate-pulse rounded bg-muted/70" />
          </div>
          <ul className="divide-y">
            {Array.from({ length: rows }, (_, i) => (
              <li key={i} className="flex items-center gap-4 py-3">
                <div className="aspect-video w-36 shrink-0 animate-pulse rounded-md bg-muted sm:w-52" />
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex items-center justify-between gap-4">
                    <div className="h-5 animate-pulse rounded bg-muted" style={{ width: `${45 + ((i * 17 + g * 11) % 35)}%` }} />
                    <div className="h-4 w-16 shrink-0 animate-pulse rounded bg-muted/70" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="size-5 shrink-0 animate-pulse rounded-full bg-muted" />
                    <div className="h-4 w-2/3 animate-pulse rounded bg-muted/70" />
                  </div>
                  {g === 0 && <div className="mt-0.5 h-1.5 w-full animate-pulse rounded-full bg-muted/70" />}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
