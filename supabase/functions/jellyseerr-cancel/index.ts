// Cancela um pedido de verdade: tira do Radarr/Sonarr (apagando o arquivo, se
// já chegou), remove do Jellyseerr e apaga o pedido no CineDash.
//
// Quem pode: o admin (qualquer pedido) ou quem pediu (o próprio pedido).
// O torrent que estiver baixando é parado pelo cinedash-ops no servidor
// (o qBittorrent não é acessível daqui).
//
// Segredos usados (os mesmos da função jellyseerr-request):
//   JELLYSEERR_URL, JELLYSEERR_API_KEY
// SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY já vêm do Supabase.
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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);

  const JS_URL = (Deno.env.get("JELLYSEERR_URL") ?? "").replace(/\/+$/, "");
  const JS_KEY = Deno.env.get("JELLYSEERR_API_KEY") ?? "";
  if (!JS_URL || !JS_KEY) return json({ error: "Jellyseerr não configurado na função" }, 500);

  // Quem está chamando
  const authHeader = req.headers.get("Authorization") ?? "";
  const asUser = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
  });
  const { data: auth } = await asUser.auth.getUser();
  const user = auth?.user;
  if (!user) return json({ error: "Não autenticado" }, 401);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  let requestId: string | undefined;
  try {
    ({ request_id: requestId } = await req.json());
  } catch {
    /* corpo inválido */
  }
  if (!requestId) return json({ error: "request_id obrigatório" }, 400);

  const { data: request, error: reqErr } = await admin
    .from("requests")
    .select("id, user_id, tmdb_id, media_type, title")
    .eq("id", requestId)
    .maybeSingle();
  if (reqErr) return json({ error: reqErr.message }, 500);
  if (!request) return json({ error: "Pedido não encontrado" }, 404);

  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const isAdmin = profile?.role === "admin";
  if (!isAdmin && request.user_id !== user.id) return json({ error: "Sem permissão" }, 403);

  const js = (method: string, path: string) =>
    fetch(`${JS_URL}/api/v1${path}`, {
      method,
      headers: { "X-Api-Key": JS_KEY, Accept: "application/json" },
    });

  // Registro do título no Jellyseerr (filme ou série, pelo tipo do pedido)
  const kind = request.media_type === "tv" ? "tv" : "movie";
  const steps: string[] = [];
  const info = await js("GET", `/${kind}/${request.tmdb_id}`);
  if (info.ok) {
    const mediaId: number | undefined = (await info.json())?.mediaInfo?.id;
    if (mediaId) {
      // 1) Tira do Radarr/Sonarr apagando os arquivos (o Jellyseerr usa deleteFiles=true).
      const rm = await js("DELETE", `/media/${mediaId}/file`);
      steps.push(`arr:${rm.status}`);
      // 2) Apaga o registro (e os pedidos) no Jellyseerr.
      const del = await js("DELETE", `/media/${mediaId}`);
      steps.push(`jellyseerr:${del.status}`);
      if (!del.ok && del.status !== 404) {
        return json({ error: `Jellyseerr recusou (${del.status})`, steps }, 502);
      }
    } else {
      steps.push("jellyseerr:sem-registro");
    }
  } else {
    steps.push(`jellyseerr-get:${info.status}`);
  }

  // 3) Some do CineDash.
  const { error: delErr } = await admin.from("requests").delete().eq("id", request.id);
  if (delErr) return json({ error: delErr.message, steps }, 500);

  return json({ ok: true, title: request.title, steps });
});
