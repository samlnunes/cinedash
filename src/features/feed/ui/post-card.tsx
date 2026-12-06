import { useState, useCallback } from "react";

import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { EyeOff, MessageCircle, PackageCheck, Play, Quote, Star, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import { posterUrl, tmdbFetch } from "@/shared/api/tmdb/client";
import { useAuthStore } from "@/features/auth";
import {
  useComments,
  useAddComment,
  useAllProfiles,
  useDeleteComment,
  useDeletePost,
} from "../hooks/use-feed";
import { ShareStoryButton } from "./share-story";
import { MentionInput } from "./mention-input";
import { ReactionBar } from "./reaction-bar";
import { DigestCard, type DigestMeta } from "./digest-card";
import { useRateWatchedPost } from "../hooks/use-engagement";
import { t, uiLocale } from "@/shared/i18n";

type Post = {
  id: string;
  user_id: string;
  tmdb_id: number | null;
  media_type: string;
  title: string;
  poster_path: string | null;
  rating: number | null;
  body: string | null;
  spoiler?: boolean;
  created_at: string;
  /** manual = escrita pela pessoa; os outros tipos vêm do servidor (cinedash-ops/feed_bot.py). */
  kind?: "manual" | "watched" | "request_ready" | "digest";
  meta?: unknown;
  profiles: { display_name: string; avatar_url: string | null } | null;
};

interface PostCardProps {
  post: Post;
  /** Abre já com os comentários visíveis (página da publicação). */
  defaultShowComments?: boolean;
}

function formatRelative(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return t("agora");
  if (minutes < 60) return t("há {n} min", { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("há {n} h", { n: hours });
  const days = Math.floor(hours / 24);
  if (days === 1) return t("ontem");
  if (days < 7) return t("há {n} dias", { n: days });
  const weeks = Math.floor(days / 7);
  if (days < 30) return weeks === 1 ? t("há 1 semana") : t("há {n} semanas", { n: weeks });
  const months = Math.floor(days / 30);
  if (months < 12) return months === 1 ? t("há 1 mês") : t("há {n} meses", { n: months });
  const years = Math.floor(days / 365);
  return years <= 1 ? t("há 1 ano") : t("há {n} anos", { n: years });
}

function formatFullDate(dateStr: string): string {
  return new Date(dateStr).toLocaleString(uiLocale(), {
    dateStyle: "long",
    timeStyle: "short",
  });
}

function initialsOf(name: string | undefined | null) {
  return (name ?? "?")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL;
const IMAGE_BASE = import.meta.env.VITE_TMDB_IMAGE_BASE;

interface WatchedMeta {
  jellyfin_item_id?: string;
  episodes?: { s: number; e: number; name?: string }[];
}
interface RequestMeta {
  jellyfin_item_id?: string;
}

function episodeLabel(eps: { s: number; e: number }[]) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return eps.map((x) => `T${x.s}E${pad(x.e)}`).join(" · ");
}

interface TmdbDetail {
  backdrop_path: string | null;
  release_date?: string;
  first_air_date?: string;
  runtime?: number;
  episode_run_time?: number[];
  number_of_seasons?: number;
  genres?: { id: number; name: string }[];
}

/** Detalhes do TMDB para enfeitar o card (fundo, ano, gêneros, duração). */
function useTitleDetail(post: Post) {
  const endpoint = post.media_type === "tv" ? `/tv/${post.tmdb_id}` : `/movie/${post.tmdb_id}`;
  return useQuery({
    queryKey: ["feed-detail", post.media_type, post.tmdb_id],
    queryFn: () => tmdbFetch<TmdbDetail>(endpoint, { language: uiLocale() }),
    staleTime: 1000 * 60 * 60,
    enabled: post.tmdb_id != null,
  });
}

function detailLine(post: Post, d: TmdbDetail | undefined) {
  if (!d) return "";
  const year = (d.release_date || d.first_air_date || "").slice(0, 4);
  const genres = (d.genres ?? []).slice(0, 2).map((g) => g.name).join(", ");
  let length = "";
  if (post.media_type === "tv") {
    if (d.number_of_seasons)
      length = d.number_of_seasons === 1 ? t("1 temporada") : t("{n} temporadas", { n: d.number_of_seasons });
  } else if (d.runtime) {
    const h = Math.floor(d.runtime / 60);
    const m = d.runtime % 60;
    length = h ? `${h}h ${String(m).padStart(2, "0")}min` : `${m}min`;
  }
  return [year, genres, length].filter(Boolean).join(" · ");
}

function useGoToDetails(post: Post) {
  const navigate = useNavigate();
  return () => {
    if (post.tmdb_id == null) return;
    if (post.media_type === "tv") {
      navigate({ to: "/tv/$tvId", params: { tvId: String(post.tmdb_id) } });
    } else {
      navigate({ to: "/movie/$movieId", params: { movieId: String(post.tmdb_id) } });
    }
  };
}

function Stars({ value, size = "size-5" }: { value: number; size?: string }) {
  return (
    <div className="flex items-center gap-0.5" aria-label={t("Nota {n} de 5", { n: value })}>
      {[1, 2, 3, 4, 5].map((v) => (
        <div key={v} className="relative" aria-hidden>
          <Star className={`${size} text-white/25`} />
          {value >= v - 0.5 && (
            <div className="absolute inset-0 overflow-hidden" style={{ width: value >= v ? "100%" : "50%" }}>
              <Star className={`${size} fill-yellow-400 text-yellow-400`} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function TimeLink({ post }: { post: Post }) {
  return (
    <Link to="/post/$postId" params={{ postId: post.id }} className="text-muted-foreground hover:underline">
      <time dateTime={post.created_at} title={formatFullDate(post.created_at)}>
        {formatRelative(post.created_at)}
      </time>
    </Link>
  );
}

export function PostCard(props: PostCardProps) {
  const kind = props.post.kind ?? "manual";
  if (kind === "digest") {
    return <DigestCard post={{ ...props.post, meta: (props.post.meta ?? null) as DigestMeta | null }} />;
  }
  if (kind === "watched" || kind === "request_ready") return <ActivityCard {...props} />;
  return <ReviewCard {...props} />;
}

/* ------------------------------------------------------------------ */
/* Opinião escrita pela pessoa: o card grande, com a crítica em destaque */
/* ------------------------------------------------------------------ */

function ReviewCard({ post, defaultShowComments = false }: PostCardProps) {
  const [spoilerRevealed, setSpoilerRevealed] = useState(false);
  const hasSpoiler = post.spoiler && !spoilerRevealed;
  const deletePost = useDeletePost();
  const userId = useAuthStore((s) => s.user?.id);
  const isOwner = userId === post.user_id;
  const profile = post.profiles;
  const { data: detail } = useTitleDetail(post);
  const goToDetails = useGoToDetails(post);
  const backdrop = detail?.backdrop_path ? `${IMAGE_BASE}/w1280${detail.backdrop_path}` : null;
  const rated = post.rating != null && post.rating > 0;

  return (
    <article className="group/post relative overflow-hidden rounded-3xl border border-white/10 bg-card">
      {/* Fundo do filme, esfumado */}
      {backdrop && (
        <img
          src={backdrop}
          alt=""
          aria-hidden
          loading="lazy"
          className="pointer-events-none absolute inset-0 size-full object-cover object-top opacity-60"
        />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-card via-card/80 to-card/20" />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-card via-card/50 to-transparent" />

      <div className="relative p-4 sm:p-6">
        {/* Autor */}
        <header className="flex items-center gap-3">
          <Avatar className="size-10 ring-2 ring-white/15">
            <AvatarImage src={profile?.avatar_url ?? undefined} />
            <AvatarFallback className="text-sm">{initialsOf(profile?.display_name)}</AvatarFallback>
          </Avatar>
          <p className="min-w-0 flex-1 text-sm leading-tight">
            <span className="font-semibold">{profile?.display_name}</span>
            <span className="block text-muted-foreground">
              {rated ? t("avaliou") : t("comentou")} · <TimeLink post={post} />
            </span>
          </p>
          {isOwner && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover/post:opacity-100 focus-visible:opacity-100"
              onClick={() => deletePost.mutate(post.id)}
              disabled={deletePost.isPending}
              aria-label={t("Excluir publicação")}
              title={t("Excluir publicação")}
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </header>

        <div className="mt-4 flex gap-4 sm:gap-6">
          {/* Pôster */}
          <button
            type="button"
            onClick={goToDetails}
            aria-label={t("Abrir detalhes de {title}", { title: post.title })}
            className="w-24 shrink-0 self-start outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-36"
          >
            <img
              src={posterUrl(post.poster_path, "w342")}
              alt=""
              loading="lazy"
              className="aspect-[2/3] w-full rounded-xl object-cover shadow-2xl shadow-black/60 ring-1 ring-white/15 transition-transform duration-500 hover:scale-[1.03]"
            />
          </button>

          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <button
                type="button"
                onClick={goToDetails}
                className="text-left font-heading text-xl font-bold leading-tight hover:underline sm:text-2xl"
              >
                {post.title}
              </button>
              {detail && <p className="mt-1 text-sm text-muted-foreground">{detailLine(post, detail)}</p>}
            </div>

            {rated && (
              <div className="flex items-center gap-2">
                <Stars value={post.rating!} />
                <span className="text-lg font-bold tabular-nums">{post.rating!.toFixed(1)}</span>
              </div>
            )}

            {post.body &&
              (hasSpoiler ? (
                <button
                  type="button"
                  onClick={() => setSpoilerRevealed(true)}
                  className="flex w-full items-center gap-2 rounded-xl border border-dashed border-destructive/40 bg-destructive/10 px-4 py-3 text-left backdrop-blur transition-colors hover:bg-destructive/15"
                >
                  <EyeOff className="size-4 shrink-0 text-destructive" />
                  <span className="text-sm font-medium text-destructive">
                    {t("Contém spoiler — toque para revelar")}
                  </span>
                </button>
              ) : (
                <div className="relative pl-6">
                  <Quote className="absolute left-0 top-0.5 size-4 rotate-180 text-white/30" aria-hidden />
                  <ExpandableText text={post.body} large />
                </div>
              ))}
          </div>
        </div>

        <PostFooter post={post} defaultShowComments={defaultShowComments} showStory />
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Atividade automática ("assistiu", "chegou o pedido"): linha compacta */
/* ------------------------------------------------------------------ */

function ActivityCard({ post, defaultShowComments = false }: PostCardProps) {
  const kind = post.kind!;
  const userId = useAuthStore((s) => s.user?.id);
  const isOwner = userId === post.user_id;
  const profile = post.profiles;
  const goToDetails = useGoToDetails(post);
  const { data: detail } = useTitleDetail(post);
  const watched = kind === "watched" ? ((post.meta ?? {}) as WatchedMeta) : null;
  const episodes = watched?.episodes ?? [];
  const jellyfinId = ((post.meta ?? {}) as WatchedMeta & RequestMeta).jellyfin_item_id;
  const ready = kind === "request_ready";

  const verb = ready
    ? t("pediu e já chegou")
    : episodes.length > 1
      ? t("assistiu {n} episódios de", { n: episodes.length })
      : episodes.length === 1
        ? t("assistiu um episódio de")
        : t("assistiu");

  return (
    <article className="rounded-2xl border border-white/10 bg-card/60 p-3 sm:p-4">
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <Avatar className="size-10 ring-2 ring-white/10">
            <AvatarImage src={profile?.avatar_url ?? undefined} />
            <AvatarFallback className="text-sm">{initialsOf(profile?.display_name)}</AvatarFallback>
          </Avatar>
          <span
            className={`absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full ring-2 ring-card ${
              ready ? "bg-emerald-500 text-black" : "bg-white text-black"
            }`}
            aria-hidden
          >
            {ready ? <PackageCheck className="size-3" /> : <Play className="size-2.5 fill-current" />}
          </span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[15px] leading-snug">
            <span className="font-semibold">{profile?.display_name}</span>{" "}
            <span className="text-muted-foreground">{verb}</span>{" "}
            <button type="button" onClick={goToDetails} className="font-semibold hover:underline">
              {post.title}
            </button>
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[episodes.length > 0 ? episodeLabel(episodes) : detailLine(post, detail)].filter(Boolean).join(" · ")}
            {(episodes.length > 0 || detail) && " · "}
            <TimeLink post={post} />
          </p>

          {ready && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-400">
              {t("Chegou! Já dá pra assistir.")}
            </p>
          )}

          {kind === "watched" && post.rating != null && post.rating > 0 && (
            <div className="mt-2 flex items-center gap-2">
              <Stars value={post.rating} size="size-4" />
              <span className="text-sm font-semibold tabular-nums">{post.rating.toFixed(1)}</span>
            </div>
          )}

          {kind === "watched" && isOwner && !(post.rating && post.rating > 0) && post.tmdb_id != null && (
            <div className="mt-2">
              <QuickRate postId={post.id} tmdbId={post.tmdb_id} />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={goToDetails}
          aria-label={t("Abrir detalhes de {title}", { title: post.title })}
          className="shrink-0"
        >
          <img
            src={posterUrl(post.poster_path, "w185")}
            alt=""
            loading="lazy"
            className="aspect-[2/3] w-12 rounded-md object-cover ring-1 ring-white/15 transition-transform hover:scale-105 sm:w-14"
          />
        </button>
      </div>

      <div className="pl-[3.25rem]">
        <PostFooter post={post} defaultShowComments={defaultShowComments} jellyfinId={jellyfinId} compact />
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/* Rodapé comum: curtir, comentar, reagir, assistir, compartilhar      */
/* ------------------------------------------------------------------ */

function PostFooter({
  post,
  defaultShowComments,
  jellyfinId,
  showStory,
  compact,
}: {
  post: Post;
  defaultShowComments: boolean;
  jellyfinId?: string;
  showStory?: boolean;
  compact?: boolean;
}) {
  const [showComments, setShowComments] = useState(defaultShowComments);
  const { data: comments } = useComments(post.id);
  const nComments = comments?.length ?? 0;

  return (
    <div className={compact ? "mt-2" : "mt-5 border-t border-white/10 pt-3"}>
      <div className="-ml-2 flex flex-wrap items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          className={
            showComments
              ? "bg-accent text-foreground"
              : "text-muted-foreground hover:bg-accent hover:text-foreground"
          }
          onClick={() => setShowComments(!showComments)}
          aria-expanded={showComments}
          aria-label={t("comentários")}
        >
          <MessageCircle className="size-4" />
          {nComments > 0 ? (
            <span className="tabular-nums">{nComments}</span>
          ) : (
            !compact && <span className="hidden sm:inline">{t("Comentar")}</span>
          )}
        </Button>
        <ReactionBar postId={post.id} />

        <div className="ml-auto flex items-center gap-1">
          {jellyfinId && JELLYFIN_URL && (
            <Button asChild size="sm" className="h-8 rounded-full bg-white px-3 text-black hover:bg-white/90">
              <a
                href={`${JELLYFIN_URL}/web/index.html#!/details?id=${jellyfinId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Play className="size-3.5 fill-current" />
                {t("Assistir")}
              </a>
            </Button>
          )}
          {showStory && (
            <ShareStoryButton
              title={post.title}
              posterPath={post.poster_path}
              rating={post.rating}
              body={post.body}
              userName={post.profiles?.display_name ?? ""}
              avatarUrl={post.profiles?.avatar_url ?? null}
            />
          )}
        </div>
      </div>

      {showComments && (
        <div className="mt-3">
          <CommentsSection postId={post.id} comments={comments as any} />
        </div>
      )}
    </div>
  );
}

function ExpandableText({ text, large }: { text: string; large?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > (large ? 280 : 200);

  return (
    <div className={large ? "text-base leading-relaxed text-foreground sm:text-[17px]" : "text-[15px] leading-relaxed text-foreground/90"}>
      <p className={`whitespace-pre-line ${!expanded && isLong ? "line-clamp-4" : ""}`}>{text}</p>
      {isLong && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="mt-1 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          {expanded ? t("ver menos") : t("ver mais")}
        </button>
      )}
    </div>
  );
}

interface CommentData {
  id: string;
  user_id: string;
  body: string;
  parent_id?: string | null;
  created_at: string;
  profiles: { display_name: string; avatar_url: string | null } | null;
}

function CommentBody({ text }: { text: string }) {
  const { data: profiles } = useAllProfiles();
  const names = (profiles?.map((p) => p.display_name) ?? []).sort(
    (a, b) => b.length - a.length,
  );

  const parts: { text: string; mention: boolean }[] = [];
  let remaining = text;

  while (remaining.length > 0) {
    const atIdx = remaining.indexOf("@");
    if (atIdx === -1) {
      parts.push({ text: remaining, mention: false });
      break;
    }

    if (atIdx > 0) {
      parts.push({ text: remaining.slice(0, atIdx), mention: false });
      remaining = remaining.slice(atIdx);
    }

    const after = remaining.slice(1);
    const matched = names.find((n) => after.startsWith(n));
    if (matched) {
      parts.push({ text: `@${matched}`, mention: true });
      remaining = remaining.slice(1 + matched.length);
    } else {
      parts.push({ text: "@", mention: false });
      remaining = remaining.slice(1);
    }
  }

  return (
    <span className="text-sm leading-relaxed">
      {parts.map((part, i) =>
        part.mention ? (
          <span key={i} className="text-blue-500 font-medium">
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </span>
  );
}

function CommentsSection({
  postId,
  comments,
}: {
  postId: string;
  comments: CommentData[] | undefined;
}) {
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(
    null,
  );
  const [mentionedIds, setMentionedIds] = useState<Set<string>>(new Set());
  const addComment = useAddComment();
  const deleteComment = useDeleteComment();
  const userId = useAuthStore((s) => s.user?.id);

  const handleMention = useCallback((id: string) => {
    setMentionedIds((prev) => new Set(prev).add(id));
  }, []);

  const handleSubmit = () => {
    if (!text.trim()) return;
    addComment.mutate({
      postId,
      body: text.trim(),
      parentId: replyTo?.id,
      mentionedUserIds: [...mentionedIds],
    });
    setText("");
    setReplyTo(null);
    setMentionedIds(new Set());
  };

  const topLevel = comments?.filter((c) => !c.parent_id) ?? [];
  const repliesMap = new Map<string, CommentData[]>();
  for (const c of comments ?? []) {
    if (c.parent_id) {
      const list = repliesMap.get(c.parent_id) ?? [];
      list.push(c);
      repliesMap.set(c.parent_id, list);
    }
  }

  const renderComment = (comment: CommentData, indent: boolean) => {
    const profile = comment.profiles;
    const initials = (profile?.display_name ?? "?")[0].toUpperCase();
    const isOwner = userId === comment.user_id;

    return (
      <div key={comment.id} className={`flex gap-2 ${indent ? "ml-8" : ""}`}>
        <Avatar className="size-6 shrink-0">
          <AvatarImage src={profile?.avatar_url ?? undefined} />
          <AvatarFallback className="text-[9px]">{initials}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <p className="text-xs">
            <span className="font-medium">{profile?.display_name}</span>
            <span className="text-muted-foreground ml-1.5">
              {formatRelative(comment.created_at)}
            </span>
          </p>
          <CommentBody text={comment.body} />
          <div className="flex gap-2 mt-0.5">
            <button
              onClick={() =>
                setReplyTo({
                  id: comment.id,
                  name: profile?.display_name ?? "",
                })
              }
              className="text-[11px] text-muted-foreground hover:text-foreground"
            >
              {t("Responder")}
            </button>
            {isOwner && (
              <button
                onClick={() =>
                  deleteComment.mutate({ commentId: comment.id, postId })
                }
                className="text-[11px] text-muted-foreground hover:text-destructive"
              >
                {t("Excluir")}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-3 rounded-xl bg-muted/30 px-4 py-3">
      {topLevel.map((comment) => (
        <div key={comment.id} className="space-y-2">
          {renderComment(comment, false)}
          {repliesMap
            .get(comment.id)
            ?.map((reply) => renderComment(reply, true))}
        </div>
      ))}

      {replyTo && (
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <span>
            {t("Respondendo a")} <strong>{replyTo.name}</strong>
          </span>
          <button
            onClick={() => setReplyTo(null)}
            className="hover:text-foreground ml-1"
          >
            ✕
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        <MentionInput
          value={text}
          onChange={setText}
          onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
          onMention={handleMention}
          placeholder={
            replyTo
              ? t("Responder {name}...", { name: replyTo.name })
              : t("Escrever comentário...")
          }
        />
        <Button
          size="sm"
          className="h-9"
          onClick={handleSubmit}
          disabled={!text.trim() || addComment.isPending}
        >
          {t("Enviar")}
        </Button>
      </div>
    </div>
  );
}

/** Nota com um toque no post automático "assistiu" (só para quem assistiu). */
function QuickRate({ postId, tmdbId }: { postId: string; tmdbId: number }) {
  const [hover, setHover] = useState(0);
  const rate = useRateWatchedPost();
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-yellow-400/30 bg-yellow-400/5 px-3 py-2">
      <span className="text-sm text-foreground/90">{t("Que nota você dá?")}</span>
      <div className="flex" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button
            key={v}
            type="button"
            disabled={rate.isPending}
            onMouseEnter={() => setHover(v)}
            onClick={() => rate.mutate({ postId, tmdbId, rating: v })}
            aria-label={t("Nota {n} de 5", { n: v })}
            className="p-0.5 transition-transform hover:scale-110"
          >
            <Star
              className={`size-6 ${v <= hover ? "fill-yellow-400 text-yellow-400" : "text-white/30"}`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
