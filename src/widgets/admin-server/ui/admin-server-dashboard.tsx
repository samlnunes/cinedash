import { useMemo } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  HardDrive,
  MemoryStick,
  MonitorPlay,
  Pause,
  Thermometer,
} from "lucide-react";
import { t, uiLocale } from "@/shared/i18n";
import { PageHeader } from "@/shared/ui/page-header";
import { cn } from "@/shared/lib/cn";
import {
  useServerEvents,
  useServerHistory,
  useServerNow,
  type HealthPoint,
  type HealthSession,
  type ServerEvent,
} from "@/features/server-health";
import { AdminTabs } from "@/widgets/admin-requests";

const REASONS: Record<string, string> = {
  VideoCodecNotSupported: "o aparelho não toca esse formato de vídeo",
  VideoLevelNotSupported: "o aparelho não aguenta essa resolução",
  VideoProfileNotSupported: "o aparelho não aguenta esse perfil de vídeo",
  VideoRangeTypeNotSupported: "o aparelho não toca HDR / Dolby Vision",
  VideoBitDepthNotSupported: "o aparelho não toca vídeo 10-bit",
  VideoResolutionNotSupported: "o aparelho não aguenta essa resolução",
  AudioCodecNotSupported: "áudio incompatível",
  AudioChannelsOutOfRange: "canais de áudio demais",
  SubtitleCodecNotSupported: "legenda gravada na imagem",
  ContainerNotSupported: "formato do arquivo",
  ContainerBitrateExceedsLimit: "acima do limite de internet",
  VideoBitrateNotSupported: "acima do limite de internet",
  DirectPlayError: "o aparelho falhou ao tocar direto",
};

function ago(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  const rtf = new Intl.RelativeTimeFormat(uiLocale(), { numeric: "auto" });
  if (s < 60) return rtf.format(-s, "second");
  if (s < 3600) return rtf.format(-Math.round(s / 60), "minute");
  if (s < 86400) return rtf.format(-Math.round(s / 3600), "hour");
  return rtf.format(-Math.round(s / 86400), "day");
}

function clock(iso: string) {
  return new Date(iso).toLocaleString(uiLocale(), {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function tone(v: number | null | undefined, warn: number, bad: number) {
  if (v == null) return "text-muted-foreground";
  return v >= bad ? "text-red-400" : v >= warn ? "text-amber-400" : "text-emerald-400";
}
function barTone(v: number | null | undefined, warn: number, bad: number) {
  if (v == null) return "bg-muted";
  return v >= bad ? "bg-red-500" : v >= warn ? "bg-amber-500" : "bg-emerald-500";
}

/** Admin: saúde do servidor — máquina, quem está assistindo e travamentos. */
export function AdminServerDashboard() {
  const now = useServerNow();
  const history = useServerHistory(24);
  const events = useServerEvents(7);
  const s = now.data;
  const stale = s ? Date.now() - new Date(s.ts).getTime() > 3 * 60_000 : false;

  return (
    <div className="space-y-8">
      <AdminTabs />
      <PageHeader
        title={t("Servidor")}
        subtitle={
          s
            ? t("Leitura automática a cada minuto. Última {when}.", { when: ago(s.ts) })
            : t("Leitura automática a cada minuto.")
        }
      />

      {stale && (
        <div className="flex items-center gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <AlertTriangle className="size-4 shrink-0" />
          {t("O monitor não manda leitura há mais de 3 minutos. O servidor pode estar desligado ou sem internet.")}
        </div>
      )}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Cpu} label={t("Processador")} value={s?.cpu_pct} unit="%" warn={75} bad={95}
          hint={s?.load1 != null ? t("carga {n}", { n: s.load1.toFixed(1) }) : undefined} />
        <Stat icon={Thermometer} label={t("Temperatura")} value={s?.temp_c} unit="°C" warn={75} bad={85} max={100} />
        <Stat icon={MemoryStick} label={t("Memória")} value={s?.ram_pct} unit="%" warn={80} bad={92} />
        <Stat icon={HardDrive} label={t("Disco de filmes")} value={s?.disk_pct} unit="%" warn={88} bad={95} />
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-semibold">{t("Assistindo agora")}</h2>
        {!s || s.sessions.length === 0 ? (
          <p className="rounded-2xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            {now.isLoading ? t("Carregando…") : t("Ninguém assistindo neste momento.")}
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 [&>*]:min-w-0">
            {s.sessions.map((x) => (
              <SessionCard key={x.id} s={x} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-baseline sm:justify-between">
          <h2 className="font-heading text-lg font-semibold">{t("Últimas 24 horas")}</h2>
          <Legend />
        </div>
        <HistoryChart points={history.data ?? []} events={events.data ?? []} />
      </section>

      <EventsSection events={events.data ?? []} loading={events.isLoading} />
    </div>
  );
}

function Stat({
  icon: Icon, label, value, unit, warn, bad, max = 100, hint,
}: {
  icon: typeof Cpu; label: string; value: number | null | undefined; unit: string;
  warn: number; bad: number; max?: number; hint?: string;
}) {
  return (
    <div className="rounded-2xl border bg-card/40 p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-4" />
        {label}
      </div>
      <div className={cn("mt-2 font-heading text-3xl font-bold tabular-nums", tone(value, warn, bad))}>
        {value == null ? "–" : Math.round(value)}
        <span className="ml-0.5 text-base font-medium text-muted-foreground">{unit}</span>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
        <div
          className={cn("h-full rounded-full transition-all", barTone(value, warn, bad))}
          style={{ width: `${Math.min(100, ((value ?? 0) / max) * 100)}%` }}
        />
      </div>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

const STATUS = {
  ok: { label: "Liso", cls: "bg-emerald-500/15 text-emerald-300" },
  slow: { label: "No limite", cls: "bg-amber-500/15 text-amber-300" },
  stutter: { label: "Travando", cls: "bg-red-500/15 text-red-300" },
} as const;

function fmtTime(sec: number) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60);
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m} min`;
}

function SessionCard({ s }: { s: HealthSession }) {
  const st = STATUS[s.status] ?? STATUS.ok;
  const transcoding = s.fps != null;
  const progress = s.runtime ? Math.min(100, (s.pos / s.runtime) * 100) : 0;
  return (
    <div className="min-w-0 space-y-3 rounded-2xl border bg-card/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-medium">{s.title}</p>
          <p className="truncate text-sm text-muted-foreground">
            {s.user} · {s.client} · {s.device}
          </p>
        </div>
        <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-medium", st.cls)}>
          {s.paused ? (
            <span className="inline-flex items-center gap-1"><Pause className="size-3" />{t("Pausado")}</span>
          ) : (
            t(st.label)
          )}
        </span>
      </div>

      <div className="h-1 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-foreground/60" style={{ width: `${progress}%` }} />
      </div>

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-xs [&_dd]:break-words">
        <dt className="text-muted-foreground">{t("Arquivo")}</dt>
        <dd className="text-right">{s.source}</dd>
        <dt className="text-muted-foreground">{t("Como toca")}</dt>
        <dd className="text-right">
          {transcoding
            ? t("Convertendo no servidor")
            : s.method === "DirectStream"
              ? t("Direto (só ajusta o áudio)")
              : t("Direto")}
        </dd>
        {transcoding && (
          <>
            <dt className="text-muted-foreground">{t("Velocidade")}</dt>
            <dd className={cn("text-right tabular-nums", (s.fps ?? 0) < (s.src_fps || 24) * 0.95 ? "text-amber-300" : "")}>
              {t("{fps} de {src} quadros/s", { fps: s.fps ?? 0, src: Math.round(s.src_fps || 24) })}
            </dd>
            <dt className="text-muted-foreground">{t("Folga")}</dt>
            <dd className={cn("text-right tabular-nums", (s.margin ?? 0) < 20 ? "text-red-300" : "")}>
              {(s.margin ?? 0) < 60 ? `${Math.max(0, s.margin ?? 0)} s` : fmtTime(s.margin ?? 0)}
            </dd>
            {s.reasons && s.reasons.length > 0 && (
              <>
                <dt className="text-muted-foreground">{t("Por quê")}</dt>
                <dd className="text-right">{s.reasons.map((r) => t(REASONS[r] ?? r)).join(", ")}</dd>
              </>
            )}
          </>
        )}
        <dt className="text-muted-foreground">{t("Posição")}</dt>
        <dd className="text-right tabular-nums">
          {fmtTime(s.pos)} / {fmtTime(s.runtime)}
        </dd>
      </dl>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-sky-400" />{t("Processador")}</span>
      <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-amber-400" />{t("Convertendo")}</span>
      <span className="inline-flex items-center gap-1.5"><i className="size-2 rounded-full bg-red-500" />{t("Travamento")}</span>
    </div>
  );
}

function HistoryChart({ points, events }: { points: HealthPoint[]; events: ServerEvent[] }) {
  const W = 1000, H = 180;
  const end = Date.now(), start = end - 24 * 3600_000;
  const x = (iso: string) => ((new Date(iso).getTime() - start) / (end - start)) * W;
  const y = (v: number) => H - (Math.min(100, v) / 100) * (H - 10);

  const { line, area } = useMemo(() => {
    const pts = points.filter((p) => p.cpu_pct != null);
    if (!pts.length) return { line: "", area: "" };
    const l = pts.map((p, i) => `${i ? "L" : "M"}${x(p.bucket).toFixed(1)},${y(p.cpu_pct!).toFixed(1)}`).join(" ");
    return { line: l, area: `${l} L${x(pts[pts.length - 1].bucket).toFixed(1)},${H} L${x(pts[0].bucket).toFixed(1)},${H} Z` };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points]);

  const stutters = events.filter((e) => e.kind === "stutter" && new Date(e.ts).getTime() >= start);
  const hours = [0, 6, 12, 18, 24].map((h) => new Date(start + h * 3600_000));

  return (
    <div className="rounded-2xl border bg-card/40 p-4">
      {points.length === 0 ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          {t("Ainda juntando dados. O gráfico enche ao longo do dia.")}
        </p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H + 14}`} className="h-48 w-full" preserveAspectRatio="none">
          {[25, 50, 75].map((g) => (
            <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} className="stroke-border" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
          ))}
          {points.map((p) =>
            p.transcodes > 0 ? (
              <rect key={p.bucket} x={x(p.bucket)} y={H + 4} width={W / 288 + 0.5} height={8} className="fill-amber-400/80" />
            ) : null,
          )}
          <path d={area} className="fill-sky-400/15" />
          <path d={line} className="fill-none stroke-sky-400" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          {stutters.map((e) => (
            <g key={e.id}>
              <line x1={x(e.ts)} x2={x(e.ts)} y1={0} y2={H} className="stroke-red-500/70" strokeWidth={1.5} vectorEffect="non-scaling-stroke" />
              <title>{`${clock(e.ts)} · ${e.title}`}</title>
            </g>
          ))}
        </svg>
      )}
      <div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted-foreground">
        {hours.map((d, i) => (
          <span key={i}>{d.toLocaleTimeString(uiLocale(), { hour: "2-digit", minute: "2-digit" })}</span>
        ))}
      </div>
    </div>
  );
}

function EventsSection({ events, loading }: { events: ServerEvent[]; loading: boolean }) {
  const stutters = events.filter((e) => e.kind === "stutter" && e.severity === "critical");
  const people = new Set(stutters.map((e) => (e.meta?.user as string) ?? "")).size;
  const open = events.filter((e) => !e.resolved_at);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-heading text-lg font-semibold">{t("Ocorrências dos últimos 7 dias")}</h2>
        {events.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {stutters.length === 1 ? t("1 travamento") : t("{n} travamentos", { n: stutters.length })}
            {people > 0 && ` · ${people === 1 ? t("1 pessoa afetada") : t("{p} pessoas afetadas", { p: people })}`}
            {open.length > 0 && ` · ${t("{n} em aberto", { n: open.length })}`}
          </p>
        )}
      </div>
      {events.length === 0 ? (
        <p className="flex items-center justify-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-sm text-muted-foreground">
          <CheckCircle2 className="size-4 text-emerald-400" />
          {loading ? t("Carregando…") : t("Nada de errado por aqui.")}
        </p>
      ) : (
        <ul className="divide-y rounded-2xl border bg-card/40">
          {events.map((e) => (
            <li key={e.id} className="flex gap-3 px-4 py-3">
              <span
                className={cn(
                  "mt-1.5 size-2 shrink-0 rounded-full",
                  e.resolved_at ? "bg-muted-foreground/40" : e.severity === "critical" ? "bg-red-500" : "bg-amber-400",
                )}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className="font-medium">
                    {e.kind === "stutter" && <MonitorPlay className="mr-1.5 inline size-4 align-[-2px] text-muted-foreground" />}
                    {e.title}
                  </p>
                  <span className="text-xs tabular-nums text-muted-foreground">{clock(e.ts)}</span>
                </div>
                {e.detail && <p className="text-sm text-muted-foreground">{e.detail}</p>}
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {e.resolved_at
                    ? t("Resolvido {when}", { when: ago(e.resolved_at) })
                    : t("Em aberto · visto {when}", { when: ago(e.last_seen) })}
                  {e.count > 1 && ` · ${t("{n} leituras", { n: e.count })}`}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
