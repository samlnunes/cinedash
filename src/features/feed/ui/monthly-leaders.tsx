import type { LucideIcon } from "lucide-react";
import { MessageCircle, Star, Tv } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import { t, uiLocale } from "@/shared/i18n";
import { useMonthlyLeaders, type Leader } from "../hooks/use-engagement";

function initials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/** Três destaques do mês, no topo do feed. Some quando ainda não há ninguém. */
export function MonthlyLeaders() {
  const { data } = useMonthlyLeaders();
  if (!data) return null;
  const month = new Date().toLocaleDateString(uiLocale(), { month: "long" });
  const items: { Icon: LucideIcon; label: string; leader: Leader | null; unit: (n: number) => string }[] = [
    { Icon: Tv, label: t("Maratonista"), leader: data.watcher, unit: (n) => (n === 1 ? t("1 assistido") : t("{n} assistidos", { n })) },
    { Icon: Star, label: t("Crítico"), leader: data.critic, unit: (n) => (n === 1 ? t("1 nota") : t("{n} notas", { n })) },
    { Icon: MessageCircle, label: t("Papo bom"), leader: data.talker, unit: (n) => (n === 1 ? t("1 comentário") : t("{n} comentários", { n })) },
  ];
  if (!items.some((i) => i.leader)) return null;

  return (
    <section className="mt-6" aria-label={t("Destaques de {mes}", { mes: month })}>
      <h2 className="mb-2 px-1 text-sm font-semibold text-muted-foreground">
        {t("Destaques de {mes}", { mes: month })}
      </h2>
      <div className="grid grid-cols-3 gap-2">
        {items.map((i) => (
          <div key={i.label} className="flex min-w-0 flex-col items-center gap-1.5 rounded-2xl border bg-card/60 px-2 py-3 text-center">
            <span className="flex items-center gap-1 text-[11px] uppercase tracking-wide text-muted-foreground">
              <i.Icon className="size-3.5" aria-hidden /> {i.label}
            </span>
            {i.leader ? (
              <>
                <Avatar className="size-10 ring-2 ring-border">
                  <AvatarImage src={i.leader.avatar_url ?? undefined} />
                  <AvatarFallback className="text-xs">{initials(i.leader.display_name)}</AvatarFallback>
                </Avatar>
                <span className="w-full truncate text-sm font-semibold">{i.leader.display_name}</span>
                <span className="text-xs text-muted-foreground">{i.unit(i.leader.value)}</span>
              </>
            ) : (
              <span className="py-4 text-xs text-muted-foreground">{t("Ninguém ainda")}</span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
