// Séries que já estão no Jellyfin: { tv: { "<tmdbId>": "<jellyfinId>" } }.
// Complementa a jellyfin-list-all (que só traz filmes) para o site mostrar
// "Assistir" em vez de "Pedir série".
//
// Segredos usados (os mesmos da jellyfin-list-all): JELLYFIN_URL, JELLYFIN_API_KEY
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const url = (Deno.env.get("JELLYFIN_URL") ?? "").replace(/\/+$/, "");
  const key = Deno.env.get("JELLYFIN_API_KEY") ?? "";
  if (!url || !key) {
    return new Response(JSON.stringify({ error: "Jellyfin não configurado na função" }), {
      status: 500,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const res = await fetch(
    `${url}/Items?Recursive=true&IncludeItemTypes=Series&Fields=ProviderIds&Limit=10000`,
    { headers: { "X-Emby-Token": key, Accept: "application/json" } },
  );
  if (!res.ok) {
    return new Response(JSON.stringify({ error: `Jellyfin ${res.status}` }), {
      status: 502,
      headers: { ...cors, "Content-Type": "application/json" },
    });
  }

  const items: { Id: string; ProviderIds?: { Tmdb?: string } }[] = (await res.json()).Items ?? [];
  const tv: Record<string, string> = {};
  for (const i of items) {
    const tmdb = i.ProviderIds?.Tmdb;
    if (tmdb) tv[tmdb] = i.Id;
  }

  return new Response(JSON.stringify({ tv }), {
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "max-age=300" },
  });
});
