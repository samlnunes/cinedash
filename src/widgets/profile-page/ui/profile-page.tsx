import { useState, useRef, useCallback, useEffect } from "react";
import { ServerAccountSection } from "@/features/server-account";
import { Link } from "@tanstack/react-router";
import { useContentLanguage } from "@/features/content-language";
import { CONTENT_LANGUAGES } from "@/shared/lib/content-language";
import { useQuery } from "@tanstack/react-query";
import Cropper from "react-easy-crop";
import type { Area } from "react-easy-crop";
import { Camera, ChevronRight, Pencil, Star } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Input } from "@/shared/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";
import { useAuthStore } from "@/features/auth";
import { t, uiLocale } from "@/shared/i18n";
import { supabase } from "@/lib/supabase";
import { posterUrl } from "@/shared/api/tmdb/client";
import { useWatchlist } from "@/features/watchlist";
import { useMyRequests, RequestCard } from "@/features/requests";
import { BadgeGrid, FeedPreferences } from "@/features/feed";

async function getCroppedBlob(imageSrc: string, crop: Area): Promise<Blob> {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((r) => (image.onload = r));

  const canvas = document.createElement("canvas");
  const size = 512;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.drawImage(
    image,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    size,
    size,
  );

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob!), "image/jpeg", 0.9);
  });
}

export function ProfilePage() {
  const profile = useAuthStore((s) => s.profile);
  const user = useAuthStore((s) => s.user);
  const fetchProfile = useAuthStore((s) => s.fetchProfile);

  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // Cropper state
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedArea, setCroppedArea] = useState<Area | null>(null);

  useEffect(() => {
    if (!profile) return;

    setDisplayName(profile?.display_name);
  }, [profile]);

  const [editOpen, setEditOpen] = useState(false);
  const { data: watchlist } = useWatchlist();
  const { data: requests } = useMyRequests();
  const { data: posts } = useQuery({
    queryKey: ["profile-posts", profile?.id],
    enabled: !!profile?.id,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posts")
        .select("id, title, poster_path, rating, body, created_at")
        .eq("user_id", profile!.id)
        .neq("kind", "digest")
        .order("created_at", { ascending: false })
        .limit(4);
      if (error) throw error;
      return data;
    },
  });
  const { data: counts } = useQuery({
    queryKey: ["profile-counts", profile?.id],
    enabled: !!profile?.id,
    queryFn: async () => {
      const [p, r] = await Promise.all([
        supabase.from("posts").select("id", { count: "exact", head: true }).eq("user_id", profile!.id),
        supabase.from("ratings").select("id", { count: "exact", head: true }).eq("user_id", profile!.id),
      ]);
      return { posts: p.count ?? 0, ratings: r.count ?? 0 };
    },
  });

  const stats = [
    { label: t("Na lista"), value: watchlist?.length },
    { label: t("Pedidos"), value: requests?.length },
    { label: t("Disponíveis"), value: requests?.filter((r) => r.status === "done").length },
    { label: t("Avaliações"), value: counts?.ratings },
    { label: t("Publicações"), value: counts?.posts },
  ];
  const coverPosters = (watchlist ?? [])
    .map((w) => w.poster_path)
    .filter((p): p is string => !!p)
    .slice(0, 10);
  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString(uiLocale(), { month: "long", year: "numeric" })
    : null;

  const avatarUrl = profile?.avatar_url ?? undefined;
  const initials = (profile?.display_name ?? "?")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleSaveName = async () => {
    if (!profile || !displayName.trim()) return;
    setSaving(true);
    setMessage("");

    const { error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim() })
      .eq("id", profile.id);

    if (error) {
      setMessage(t("Erro ao salvar nome."));
    } else {
      await fetchProfile(profile.id);
      setMessage(t("Nome atualizado!"));
      setEditOpen(false);
    }
    setSaving(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setCropImage(url);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    // Reset input so same file can be selected again
    e.target.value = "";
  };

  const onCropComplete = useCallback((_: Area, croppedAreaPixels: Area) => {
    setCroppedArea(croppedAreaPixels);
  }, []);

  const handleCropSave = async () => {
    if (!cropImage || !croppedArea || !profile) return;

    setUploading(true);
    setMessage("");
    setCropImage(null);

    try {
      const blob = await getCroppedBlob(cropImage, croppedArea);
      const path = `${profile.id}/avatar.jpg`;

      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, blob, { upsert: true, contentType: "image/jpeg" });

      if (uploadError) {
        setMessage(t("Erro ao enviar foto."));
        setUploading(false);
        return;
      }

      const {
        data: { publicUrl },
      } = supabase.storage.from("avatars").getPublicUrl(path);

      const url = `${publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_url: url })
        .eq("id", profile.id);

      if (updateError) {
        setMessage(t("Erro ao atualizar perfil."));
      } else {
        await fetchProfile(profile.id);
        setMessage(t("Foto atualizada!"));
      }
    } finally {
      setUploading(false);
      URL.revokeObjectURL(cropImage);
    }
  };

  return (
    <div className="pb-16">
      {/* Capa: mosaico desfocado da sua lista */}
      <section className="relative left-1/2 -ml-[50vw] -mt-[var(--page-top)] h-64 w-screen overflow-hidden bg-neutral-900 md:h-80">
        {coverPosters.length > 0 && (
          <div aria-hidden className="absolute inset-0 grid grid-cols-6 gap-1 opacity-60 md:grid-cols-10">
            {coverPosters.map((p, i) => (
              <img key={i} src={posterUrl(p, "w342")} alt="" className="h-full w-full object-cover" />
            ))}
          </div>
        )}
        <div className="absolute inset-0 backdrop-blur-md" />
        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/40 to-background" />
      </section>

      {/* Identidade */}
      <div className="relative -mt-20 flex flex-col gap-5 sm:flex-row sm:items-end sm:gap-6 md:-mt-24">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="group relative w-fit shrink-0 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={t("Trocar foto")}
        >
          <Avatar className="size-32 ring-4 ring-background md:size-40">
            <AvatarImage src={avatarUrl} />
            <AvatarFallback className="text-4xl">{initials}</AvatarFallback>
          </Avatar>
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
            <Camera className="size-7" />
          </span>
          {uploading && (
            <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60 text-sm text-white">
              {t("Enviando…")}
            </span>
          )}
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelect} />

        <div className="min-w-0 flex-1 pb-1">
          <h1 className="truncate font-heading text-3xl font-bold tracking-tight md:text-4xl">
            {profile?.display_name}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {[
              memberSince && t("Membro desde {date}", { date: memberSince }),
              profile?.role === "admin" ? "Admin" : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LanguageSwitch />
          <Button variant="outline" className="w-fit" onClick={() => setEditOpen(true)}>
            <Pencil className="size-4" />
            {t("Editar perfil")}
          </Button>
        </div>
      </div>

      {message && <p className="mt-4 text-sm text-emerald-400">{message}</p>}

      {/* Números */}
      <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4 border-y py-5">
        {stats.map((st) => (
          <div key={st.label}>
            <dt className="text-sm text-muted-foreground">{st.label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{st.value ?? "–"}</dd>
          </div>
        ))}
      </dl>

      <ServerAccountSection />

      <section className="mt-10 min-w-0">
        <h2 className="mb-3 text-xl font-semibold tracking-tight">{t("Conquistas")}</h2>
        <BadgeGrid userId={profile?.id} />
      </section>

      <section className="mt-10 min-w-0">
        <h2 className="mb-3 text-xl font-semibold tracking-tight">{t("Feed e avisos")}</h2>
        <FeedPreferences />
      </section>

      {/* Minha lista */}
      <Section title={t("Minha lista")} to="/watchlist" empty={!watchlist?.length} emptyText={t("Sua lista está vazia.")}>
        <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
          {watchlist?.slice(0, 12).map((w) => (
            <Link
              key={w.id}
              {...(w.media_type === "tv"
                ? ({ to: "/tv/$tvId", params: { tvId: String(w.tmdb_id) } } as const)
                : ({ to: "/movie/$movieId", params: { movieId: String(w.tmdb_id) } } as const))}
              className="w-28 shrink-0 outline-none md:w-36"
            >
              <img
                src={posterUrl(w.poster_path, "w342")}
                alt={w.title}
                loading="lazy"
                className="aspect-[2/3] w-full rounded-md bg-muted object-cover transition-opacity hover:opacity-85"
              />
            </Link>
          ))}
        </div>
      </Section>

      <div className="grid gap-x-12 lg:grid-cols-2">
        {/* Pedidos recentes */}
        <Section title={t("Pedidos recentes")} to="/requests" empty={!requests?.length} emptyText={t("Nenhum pedido ainda.")}>
          <ul className="divide-y">
            {requests?.slice(0, 4).map((r) => <RequestCard key={r.id} request={r} />)}
          </ul>
        </Section>

        {/* Publicações */}
        <Section title={t("Suas publicações")} to="/feed" empty={!posts?.length} emptyText={t("Você ainda não publicou nada.")}>
          <ul className="divide-y">
            {posts?.map((p) => (
              <li key={p.id}>
                <Link
                  to="/post/$postId"
                  params={{ postId: p.id }}
                  className="-mx-2 flex gap-4 rounded-md px-2 py-3 transition-colors hover:bg-muted/50"
                >
                <img
                  src={posterUrl(p.poster_path, "w185")}
                  alt=""
                  loading="lazy"
                  className="aspect-[2/3] w-12 shrink-0 rounded bg-muted object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="truncate font-medium">{p.title}</p>
                    {p.rating != null && p.rating > 0 && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-sm">
                        <Star className="size-3.5 fill-yellow-400 text-yellow-400" />
                        {p.rating.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {p.body && <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{p.body}</p>}
                  <p className="mt-1 text-xs text-muted-foreground">
                    {new Date(p.created_at).toLocaleDateString(uiLocale(), { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      </div>

      {/* Editar perfil */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Editar perfil")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <Avatar className="size-16">
                <AvatarImage src={avatarUrl} />
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                <Camera className="size-4" />
                {t("Trocar foto")}
              </Button>
            </div>
            <div className="space-y-2">
              <label htmlFor="profile-name" className="text-sm font-medium">{t("Nome")}</label>
              <Input
                id="profile-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSaveName()}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="profile-email" className="text-sm font-medium">{t("Email")}</label>
              <Input id="profile-email" value={user?.email ?? ""} disabled />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)}>{t("Cancelar")}</Button>
            <Button onClick={handleSaveName} disabled={saving || !displayName.trim()}>
              {saving ? t("Salvando…") : t("Salvar")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Crop Modal */}
      <Dialog
        open={!!cropImage}
        onOpenChange={(open) => {
          if (!open) {
            if (cropImage) URL.revokeObjectURL(cropImage);
            setCropImage(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md p-0 gap-0">
          <DialogHeader className="p-6 pb-4">
            <DialogTitle>{t("Ajustar foto")}</DialogTitle>
          </DialogHeader>
          <div className="relative h-72 sm:h-80">
            {cropImage && (
              <Cropper
                image={cropImage}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
                style={{
                  containerStyle: { background: "var(--background)" },
                  cropAreaStyle: { border: "none" },
                  mediaStyle: { border: "none" },
                }}
              />
            )}
          </div>
          <DialogFooter className="p-4">
            <Button
              variant="outline"
              onClick={() => {
                if (cropImage) URL.revokeObjectURL(cropImage);
                setCropImage(null);
              }}
            >
              {t("Cancelar")}
            </Button>
            <Button onClick={handleCropSave} disabled={uploading}>
              {uploading ? t("Salvando...") : t("Salvar")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Section({
  title,
  to,
  empty,
  emptyText,
  children,
}: {
  title: string;
  to: "/watchlist" | "/requests" | "/feed";
  empty: boolean;
  emptyText: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10 min-w-0">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
        <Link to={to} className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground">
          {t("Ver tudo")}
          <ChevronRight className="size-4" />
        </Link>
      </div>
      {empty ? <p className="py-6 text-sm text-muted-foreground">{emptyText}</p> : children}
    </section>
  );
}

/** Idioma de títulos, sinopses e trailers (salvo na conta). */
function LanguageSwitch() {
  const { language, setLanguage } = useContentLanguage();
  return (
    <div
      role="radiogroup"
      aria-label={t("Idioma do conteúdo")}
      title={t("Idioma de títulos, sinopses e trailers")}
      className="flex rounded-full border p-0.5 text-sm"
    >
      {CONTENT_LANGUAGES.map((l) => (
        <button
          key={l.value}
          type="button"
          role="radio"
          aria-checked={language === l.value}
          onClick={() => setLanguage(l.value)}
          className={`rounded-full px-3.5 py-1.5 transition-colors ${
            language === l.value ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
