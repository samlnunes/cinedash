import { useMemo, useState, type FormEvent } from "react";
import { Ban, KeyRound, MoreHorizontal, RotateCcw, Search, UserPlus } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { t, uiLocale } from "@/shared/i18n";
import { PageHeader } from "@/shared/ui/page-header";
import { Button } from "@/shared/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import {
  PasswordInput,
  useServerUserAction,
  useServerUsers,
  type ServerUser,
  type SiteAccount,
} from "@/features/server-account";
import { AdminTabs } from "@/widgets/admin-requests";

/** Admin: usuários do Jellyfin — criar, trocar senha, desativar e ligar à conta do CineDash. */
export function AdminUsersDashboard() {
  const { data, isLoading, isError, error } = useServerUsers();
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);

  const users = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.users ?? [])
      .filter((u) => !q || u.name.toLowerCase().includes(q))
      .sort((a, b) => Number(a.disabled) - Number(b.disabled) || a.name.localeCompare(b.name, uiLocale()));
  }, [data, query]);

  const accounts = data?.accounts ?? [];
  const accountFor = (jfId: string) => accounts.find((a) => a.jellyfin_user_id === jfId) ?? null;
  const unlinked = accounts.filter(
    (a) => !a.jellyfin_user_id || !data?.users.some((u) => u.id === a.jellyfin_user_id),
  );

  return (
    <div className="space-y-8">
      <AdminTabs />
      <PageHeader
        title={t("Usuários do servidor")}
        subtitle={t("Contas do Jellyfin. Ligadas a uma conta do CineDash, a pessoa troca a própria senha no Perfil.")}
        actions={
          <>
            <label className="relative block w-full sm:w-60">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("Buscar usuário")}
                className="h-10 w-full rounded-full border bg-transparent pl-9 pr-4 text-sm outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground/40"
              />
            </label>
            <Button className="h-10 rounded-full px-5" onClick={() => setCreating((c) => !c)}>
              <UserPlus className="size-4" />
              {t("Novo usuário")}
            </Button>
          </>
        }
      />

      {creating && <CreateUser accounts={unlinked} onDone={() => setCreating(false)} />}

      {isError && <p className="text-destructive">{(error as Error).message}</p>}

      {isLoading ? (
        <ul className="divide-y border-y" aria-hidden>
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-4">
              <div className="min-w-[10rem] flex-1 space-y-2">
                <div className="h-4 w-28 animate-pulse rounded bg-muted" style={{ width: `${6 + ((i * 3) % 5)}rem` }} />
                <div className="h-3 w-20 animate-pulse rounded bg-muted/70" />
              </div>
              <div className="flex items-center gap-2">
                <div className="size-7 animate-pulse rounded-full bg-muted" />
                <div className="h-9 w-40 animate-pulse rounded-md bg-muted/70" />
              </div>
              <div className="flex gap-3">
                <div className="h-3 w-16 animate-pulse rounded bg-muted/70" />
                <div className="h-3 w-14 animate-pulse rounded bg-muted/70" />
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y border-y">
          {users.map((u) => (
            <UserRow key={u.id} user={u} account={accountFor(u.id)} accounts={accounts} />
          ))}
        </ul>
      )}

      {!isLoading && unlinked.length > 0 && (
        <p className="text-sm text-muted-foreground">
          {unlinked.length === 1
            ? t("1 conta do CineDash sem usuário no servidor: {names}.", { names: unlinked.map((a) => a.display_name).join(", ") })
            : t("{n} contas do CineDash sem usuário no servidor: {names}.", {
                n: unlinked.length,
                names: unlinked.map((a) => a.display_name).join(", "),
              })}
        </p>
      )}
    </div>
  );
}

function lastSeen(u: ServerUser) {
  const iso = u.last_activity ?? u.last_login;
  if (!iso) return t("Nunca entrou");
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return t("Ativo hoje");
  if (days === 1) return t("Ativo ontem");
  if (days < 60) return t("Ativo há {n} dias", { n: days });
  return t("Ativo em {date}", {
    date: new Date(iso).toLocaleDateString(uiLocale(), { month: "short", year: "numeric" }),
  });
}

function UserRow({ user, account, accounts }: { user: ServerUser; account: SiteAccount | null; accounts: SiteAccount[] }) {
  const action = useServerUserAction();
  const [mode, setMode] = useState<"idle" | "password" | "disable">("idle");
  const [password, setPassword] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

  const run = (body: Parameters<typeof action.mutate>[0], ok: string) => {
    setSaved(null);
    action.mutate(body, {
      onSuccess: () => {
        setSaved(ok);
        setMode("idle");
        setPassword("");
      },
    });
  };

  const submitPassword = (e: FormEvent) => {
    e.preventDefault();
    run({ action: "set_password", jellyfin_user_id: user.id, password }, t("Senha trocada."));
  };

  return (
    <li className={`py-4 ${user.disabled ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="min-w-[10rem] flex-1">
          <p className="flex items-center gap-2 text-base font-semibold">
            {user.name}
            {user.is_admin && <span className="rounded bg-foreground/10 px-1.5 py-0.5 text-xs font-medium">Admin</span>}
            {user.disabled && (
              <span className="rounded bg-amber-400/15 px-1.5 py-0.5 text-xs font-medium text-amber-400">
                {t("Desativado")}
              </span>
            )}
          </p>
          <p className="text-sm text-muted-foreground">{lastSeen(user)}</p>
        </div>

        {/* Conta do CineDash ligada */}
        <label className="flex items-center gap-2">
          <Avatar className="size-7">
            <AvatarImage src={account?.avatar_url ?? undefined} />
            <AvatarFallback className="text-[11px]">{account?.display_name?.[0] ?? "–"}</AvatarFallback>
          </Avatar>
          <span className="sr-only">{t("Conta do CineDash")}</span>
          <select
            value={account?.id ?? ""}
            disabled={action.isPending}
            onChange={(e) => {
              const profileId = e.target.value;
              if (profileId) run({ action: "link", profile_id: profileId, jellyfin_user_id: user.id }, t("Conta ligada."));
              else if (account) run({ action: "link", profile_id: account.id, jellyfin_user_id: null }, t("Conta desligada."));
            }}
            className="h-9 max-w-[13rem] truncate rounded-md border bg-background px-2 text-sm outline-none focus:border-foreground/40"
          >
            <option value="">{t("Sem conta do CineDash")}</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.display_name}
              </option>
            ))}
          </select>
        </label>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label={t("Ações de {name}", { name: user.name })}
              className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground data-[state=open]:bg-foreground/10 data-[state=open]:text-foreground"
            >
              <MoreHorizontal className="size-5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuItem onSelect={() => { setSaved(null); setMode("password"); }}>
              <KeyRound className="size-4" />
              {t("Trocar senha")}
            </DropdownMenuItem>
            {!user.is_admin &&
              (user.disabled ? (
                <DropdownMenuItem
                  onSelect={() =>
                    run({ action: "set_disabled", jellyfin_user_id: user.id, disabled: false }, t("Acesso reativado."))
                  }
                >
                  <RotateCcw className="size-4" />
                  {t("Reativar acesso")}
                </DropdownMenuItem>
              ) : (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem variant="destructive" onSelect={() => { setSaved(null); setMode("disable"); }}>
                    <Ban className="size-4" />
                    {t("Desativar acesso")}
                  </DropdownMenuItem>
                </>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {mode === "password" && (
        <form onSubmit={submitPassword} className="mt-4 rounded-lg bg-foreground/[0.04] p-4">
          <p className="mb-3 text-sm font-medium">{t("Nova senha para {name}", { name: user.name })}</p>
          <div className="flex flex-wrap items-center gap-2">
            <PasswordInput value={password} onChange={setPassword} autoFocus className="w-full sm:w-72" />
            <Button type="submit" className="h-10" disabled={password.length < 6 || action.isPending}>
              {action.isPending ? t("Salvando…") : t("Salvar senha")}
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={() => { setMode("idle"); setPassword(""); action.reset(); }}>
              {t("Cancelar")}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{t("Mínimo de 6 caracteres. Mande a senha para a pessoa; ela pode trocar depois no Perfil.")}</p>
        </form>
      )}

      {mode === "disable" && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-lg bg-destructive/10 p-4">
          <p className="flex-1 text-sm">
            {t("Desativar {name}? A pessoa não consegue mais entrar no Jellyfin até você reativar.", { name: user.name })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="destructive"
              disabled={action.isPending}
              onClick={() => run({ action: "set_disabled", jellyfin_user_id: user.id, disabled: true }, t("Acesso desativado."))}
            >
              {action.isPending ? t("Desativando…") : t("Desativar")}
            </Button>
            <Button variant="ghost" onClick={() => setMode("idle")}>
              {t("Cancelar")}
            </Button>
          </div>
        </div>
      )}

      {action.isError && <p className="mt-2 text-sm text-destructive">{action.error.message}</p>}
      {saved && !action.isError && <p className="mt-2 text-sm text-emerald-400">{saved}</p>}
    </li>
  );
}

function CreateUser({ accounts, onDone }: { accounts: SiteAccount[]; onDone: () => void }) {
  const action = useServerUserAction();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [profileId, setProfileId] = useState("");

  const submit = (e: FormEvent) => {
    e.preventDefault();
    action.mutate(
      { action: "create", name: name.trim(), password, ...(profileId ? { profile_id: profileId } : {}) },
      { onSuccess: onDone },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border p-4 sm:p-5">
      <h2 className="text-lg font-semibold">{t("Novo usuário no servidor")}</h2>
      <div className="flex flex-wrap gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t("Nome de usuário")}
          autoFocus
          autoComplete="off"
          className="h-10 w-full rounded-md border bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-foreground/40 sm:w-52"
        />
        <PasswordInput value={password} onChange={setPassword} placeholder={t("Senha")} className="w-full sm:w-52" />
        <select
          value={profileId}
          onChange={(e) => setProfileId(e.target.value)}
          className="h-10 w-full rounded-md border bg-background px-2 text-sm outline-none focus:border-foreground/40 sm:w-56"
        >
          <option value="">{t("Ligar a uma conta do CineDash (opcional)")}</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.display_name}
            </option>
          ))}
        </select>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={!name.trim() || password.length < 6 || action.isPending}>
          {action.isPending ? t("Criando…") : t("Criar usuário")}
        </Button>
        <Button type="button" variant="ghost" onClick={onDone}>
          {t("Cancelar")}
        </Button>
        {action.isError ? (
          <span className="text-sm text-destructive">{action.error.message}</span>
        ) : (
          <span className="text-sm text-muted-foreground">{t("Senha com no mínimo 6 caracteres.")}</span>
        )}
      </div>
    </form>
  );
}
