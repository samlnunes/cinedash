// Contas do Jellyfin geridas pelo CineDash.
//
// Cada conta do CineDash pode estar ligada a um usuário do Jellyfin. O vínculo
// fica em auth.users.app_metadata.jellyfin_user_id — só o servidor grava ali,
// então ninguém consegue se ligar à conta de outra pessoa.
//
// Ações (POST { action, ... }):
//   Qualquer pessoa logada:
//     me                          → a própria conta do Jellyfin (ou null)
//     my_password { password }    → troca a própria senha
//   Só admin:
//     list                        → usuários do Jellyfin + contas do CineDash
//     create { name, password, profile_id? }
//     set_password { jellyfin_user_id, password }
//     set_disabled { jellyfin_user_id, disabled }
//     link { profile_id, jellyfin_user_id | null }
//
// Segredos: JELLYFIN_URL, JELLYFIN_API_KEY (os mesmos da jellyfin-series).
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });

type JfUser = {
  Id: string;
  Name: string;
  LastLoginDate?: string;
  LastActivityDate?: string;
  Policy: Record<string, unknown> & { IsAdministrator: boolean; IsDisabled: boolean };
};

const MIN_PASSWORD = 6;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  const JF_URL = (Deno.env.get("JELLYFIN_URL") ?? "").replace(/\/+$/, "");
  const JF_KEY = Deno.env.get("JELLYFIN_API_KEY") ?? "";
  if (!JF_URL || !JF_KEY) return json({ error: "Jellyfin não configurado na função" }, 500);

  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: auth } = await asUser.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ error: "Não autenticado" }, 401);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const isAdmin = profile?.role === "admin";

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    /* corpo vazio */
  }
  const action = String(body.action ?? "");

  const jf = (method: string, path: string, payload?: unknown) =>
    fetch(`${JF_URL}${path}`, {
      method,
      headers: { "X-Emby-Token": JF_KEY, Accept: "application/json", "Content-Type": "application/json" },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });

  const getJfUser = async (id: string): Promise<JfUser | null> => {
    const r = await jf("GET", `/Users/${encodeURIComponent(id)}`);
    return r.ok ? await r.json() : null;
  };

  const setPassword = async (id: string, password: unknown) => {
    if (typeof password !== "string" || password.length < MIN_PASSWORD) {
      return json({ error: `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres` }, 400);
    }
    // Com a chave de API (admin) o Jellyfin aceita a nova senha sem pedir a atual.
    const r = await jf("POST", `/Users/${encodeURIComponent(id)}/Password`, {
      CurrentPw: "",
      NewPw: password,
      ResetPassword: false,
    });
    if (!r.ok) return json({ error: `Jellyfin recusou (${r.status})` }, 502);
    return json({ ok: true });
  };

  const publicUser = (u: JfUser) => ({
    id: u.Id,
    name: u.Name,
    is_admin: u.Policy.IsAdministrator,
    disabled: u.Policy.IsDisabled,
    last_login: u.LastLoginDate ?? null,
    last_activity: u.LastActivityDate ?? null,
  });

  const linkedId = (u: { app_metadata?: Record<string, unknown> }) =>
    (u.app_metadata?.jellyfin_user_id as string | undefined) ?? null;

  const setLink = async (profileId: string, jellyfinId: string | null) => {
    const { data: target, error } = await admin.auth.admin.getUserById(profileId);
    if (error || !target?.user) return "Conta do CineDash não encontrada";
    const { error: upErr } = await admin.auth.admin.updateUserById(profileId, {
      app_metadata: { ...target.user.app_metadata, jellyfin_user_id: jellyfinId },
    });
    return upErr?.message ?? null;
  };

  // ---- Qualquer pessoa logada ----
  if (action === "me" || action === "my_password") {
    const id = linkedId(user);
    const jfUser = id ? await getJfUser(id) : null;
    if (action === "me") return json({ account: jfUser ? publicUser(jfUser) : null, server_url: JF_URL });
    if (!jfUser) return json({ error: "Sua conta ainda não está ligada ao servidor" }, 400);
    return setPassword(jfUser.Id, body.password);
  }

  // ---- Só admin ----
  if (!isAdmin) return json({ error: "Sem permissão" }, 403);

  if (action === "list") {
    const r = await jf("GET", "/Users");
    if (!r.ok) return json({ error: `Jellyfin ${r.status}` }, 502);
    const users: JfUser[] = await r.json();

    const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const { data: profiles } = await admin.from("profiles").select("id, display_name, avatar_url");
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]));
    const accounts = (list?.users ?? []).map((u) => ({
      id: u.id,
      display_name: byId.get(u.id)?.display_name ?? u.email ?? "",
      avatar_url: byId.get(u.id)?.avatar_url ?? null,
      jellyfin_user_id: linkedId(u),
    }));

    return json({ users: users.map(publicUser), accounts, server_url: JF_URL });
  }

  if (action === "create") {
    const name = String(body.name ?? "").trim();
    if (!name) return json({ error: "Informe o nome de usuário" }, 400);
    const password = body.password;
    if (typeof password !== "string" || password.length < MIN_PASSWORD) {
      return json({ error: `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres` }, 400);
    }
    const r = await jf("POST", "/Users/New", { Name: name, Password: password });
    if (!r.ok) {
      const text = await r.text();
      return json({ error: /exist/i.test(text) ? "Já existe um usuário com esse nome" : `Jellyfin recusou (${r.status})` }, 400);
    }
    const created: JfUser = await r.json();
    if (typeof body.profile_id === "string" && body.profile_id) {
      const err = await setLink(body.profile_id, created.Id);
      if (err) return json({ user: publicUser(created), warning: err });
    }
    return json({ user: publicUser(created) });
  }

  if (action === "set_password") {
    return setPassword(String(body.jellyfin_user_id ?? ""), body.password);
  }

  if (action === "set_disabled") {
    const u = await getJfUser(String(body.jellyfin_user_id ?? ""));
    if (!u) return json({ error: "Usuário não encontrado" }, 404);
    if (u.Policy.IsAdministrator) return json({ error: "Não dá para desativar um administrador" }, 400);
    const r = await jf("POST", `/Users/${u.Id}/Policy`, { ...u.Policy, IsDisabled: Boolean(body.disabled) });
    if (!r.ok) return json({ error: `Jellyfin recusou (${r.status})` }, 502);
    return json({ ok: true });
  }

  if (action === "link") {
    const profileId = String(body.profile_id ?? "");
    const jellyfinId = body.jellyfin_user_id ? String(body.jellyfin_user_id) : null;
    if (!profileId) return json({ error: "profile_id obrigatório" }, 400);
    if (jellyfinId) {
      if (!(await getJfUser(jellyfinId))) return json({ error: "Usuário do Jellyfin não encontrado" }, 404);
      // Um usuário do Jellyfin fica ligado a uma conta só: desliga de quem tinha.
      const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
      for (const u of list?.users ?? []) {
        if (u.id !== profileId && linkedId(u) === jellyfinId) await setLink(u.id, null);
      }
    }
    const err = await setLink(profileId, jellyfinId);
    if (err) return json({ error: err }, 400);
    return json({ ok: true });
  }

  return json({ error: "Ação desconhecida" }, 400);
});
