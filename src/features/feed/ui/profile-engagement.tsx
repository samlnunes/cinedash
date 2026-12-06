import { useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Clapperboard, MessageCircle, PackageCheck, Popcorn, Star, Trophy, Tv } from "lucide-react";
import { Checkbox } from "@/shared/ui/checkbox";
import { Input } from "@/shared/ui/input";
import { Button } from "@/shared/ui/button";
import { t } from "@/shared/i18n";
import { useBadges, useMySettings, useUpdateSettings } from "../hooks/use-engagement";

const BADGE_ICONS: Record<string, LucideIcon> = {
  "first-post": Popcorn,
  cinephile: Clapperboard,
  "cinephile-50": Trophy,
  binge: Tv,
  critic: Star,
  talker: MessageCircle,
  curator: PackageCheck,
};

/** Conquistas da pessoa: as ganhas acesas, as outras com o progresso. */
export function BadgeGrid({ userId }: { userId: string | undefined }) {
  const { data } = useBadges(userId);
  if (!data) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {data.map((b) => (
        <div
          key={b.id}
          title={t(b.hint)}
          className={`rounded-2xl border px-3 py-3 ${b.earned ? "border-white/25 bg-white/[0.07]" : "opacity-60"}`}
        >
          {(() => {
            const Icon = BADGE_ICONS[b.id] ?? Star;
            return (
              <span
                className={`flex size-9 items-center justify-center rounded-full ${b.earned ? "bg-white text-black" : "bg-white/10 text-muted-foreground"}`}
                aria-hidden
              >
                <Icon className="size-4" />
              </span>
            );
          })()}
          <p className="mt-1 text-sm font-semibold leading-tight">{t(b.title)}</p>
          <p className="text-xs text-muted-foreground">{t(b.hint)}</p>
          {!b.earned && (
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-white/60" style={{ width: `${(b.progress / b.goal) * 100}%` }} />
            </div>
          )}
          {!b.earned && <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">{b.progress}/{b.goal}</p>}
        </div>
      ))}
    </div>
  );
}

/** Preferências do feed e dos avisos no WhatsApp. */
export function FeedPreferences() {
  const { data } = useMySettings();
  const update = useUpdateSettings();
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (data?.whatsapp) setPhone(data.whatsapp);
  }, [data?.whatsapp]);

  if (!data) return null;
  const digits = phone.replace(/\D/g, "");
  // Aceita com ou sem o 55 na frente.
  const normalized = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  const valid = normalized.length >= 12 && normalized.length <= 13;

  const savePhone = () => {
    update.mutate(
      { whatsapp: normalized, whatsapp_optin: true },
      { onSuccess: () => setMsg(t("Pronto! Você vai receber os avisos no WhatsApp.")) },
    );
  };

  return (
    <div className="space-y-5 rounded-2xl border bg-card/60 p-4 sm:p-5">
      <label className="flex cursor-pointer items-start gap-3">
        <Checkbox
          checked={data.auto_post}
          onCheckedChange={(v) => update.mutate({ auto_post: v === true })}
          className="mt-0.5"
        />
        <span>
          <span className="block text-sm font-medium">{t("Mostrar no feed o que eu assisto")}</span>
          <span className="block text-xs text-muted-foreground">
            {t("Quando você termina um filme ou episódio no Jellyfin, aparece no feed pra galera comentar e você dar nota.")}
          </span>
        </span>
      </label>

      <div className="space-y-2">
        <label className="flex cursor-pointer items-start gap-3">
          <Checkbox
            checked={data.whatsapp_optin}
            onCheckedChange={(v) => update.mutate({ whatsapp_optin: v === true })}
            disabled={!data.whatsapp}
            className="mt-0.5"
          />
          <span>
            <span className="block text-sm font-medium">{t("Avisos no WhatsApp")}</span>
            <span className="block text-xs text-muted-foreground">
              {t("Quando seu pedido chegar ou sair episódio novo do que você está vendo. No máximo um lembrete por semana.")}
            </span>
          </span>
        </label>
        <div className="flex gap-2 pl-7">
          <Input
            type="tel"
            inputMode="tel"
            placeholder={t("(11) 91234-5678")}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              setMsg("");
            }}
            className="max-w-56"
          />
          <Button size="sm" className="h-9" disabled={!valid || update.isPending} onClick={savePhone}>
            {t("Salvar")}
          </Button>
        </div>
        {msg && <p className="pl-7 text-xs text-emerald-400">{msg}</p>}
      </div>
    </div>
  );
}
