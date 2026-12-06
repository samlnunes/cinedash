import { useState, useCallback } from "react";

import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { EyeOff, Heart, MessageCircle, PackageCheck, Play, Star, Trash2 } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import { Button } from "@/shared/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/shared/ui/dialog";
import { posterUrl, tmdbFetch } from "@/shared/api/tmdb/client";
import { useAuthStore } from "@/features/auth";
import {
  useComments,
  useAddComment,
  useAllProfiles,
  useDeleteComment,
  useDeletePost,
  usePostLikes,
  useTogglePostLike,
} from "../hooks/use-feed";
import { ShareStoryButton } from "./share-story";
import { MentionInput } from "./mention-input";
import { ReactionBar } from "./reaction-bar";
import { DigestCard, type DigestMeta } from "./digest-card";
import { useRateWatchedPost } from "../hooks/use-engagement";
import { t, uiLocale } from "@/shared/i18n";

interface PostCardProps {
  post: {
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

const JELLYFIN_URL = import.meta.env.VITE_JELLYFIN_URL;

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

export function PostCard(props: PostCardProps) {
  if (props.post.kind === "digest") {
    return <DigestCard post={{ ...props.post, meta: (props.post.meta ?? null) as DigestMeta | null }} />;
  }
  return <RegularPostCard {...props} />;
}

function RegularPostCard({ post, defaultShowComments = false }: PostCardProps) {
  const kind = post.kind ?? "manual";
  const watched = kind === "watched" ? ((post.meta ?? {}) as WatchedMeta) : null;
  const episodes = watched?.episodes ?? [];
  const reqMeta = kind === "request_ready" ? ((post.meta ?? {}) as RequestMeta) : null;
  const jellyfinId = watched?.jellyfin_item_id ?? reqMeta?.jellyfin_item_id;
  const [showComments, setShowComments] = useState(defaultShowComments);
  const [spoilerRevealed, setSpoilerRevealed] = useState(false);
  const hasSpoiler = post.spoiler && !spoilerRevealed;
  const { data: comments } = useComments(post.id);
  const { data: likes } = usePostLikes(post.id);
  const toggleLike = useTogglePostLike();
  const deletePost = useDeletePost();
  const userId = useAuthStore((s) => s.user?.id);
  const navigate = useNavigate();
  const isOwner = userId === post.user_id;
  const profile = post.profiles;

  const initials = (profile?.display_name ?? "?")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const IMAGE_BASE = import.meta.env.VITE_TMDB_IMAGE_BASE;
  const endpoint =
    post.media_type === "tv" ? `/tv/${post.tmdb_id}` : `/movie/${post.tmdb_id}`;
  const { data: tmdbDetail, isLoading: backdropLoading } = useQuery({
    queryKey: ["feed-backdrop", post.tmdb_id],
    queryFn: () =>
      tmdbFetch<{ backdrop_path: string | null }>(endpoint, {
        language: "pt-BR",
      }),
    staleTime: 1000 * 60 * 60,
    enabled: post.tmdb_id != null,
  });
  const backdropUrl = tmdbDetail?.backdrop_path
    ? `${IMAGE_BASE}/w780${tmdbDetail.backdrop_path}`
    : null;

  const goToDetails = () => {
    if (post.media_type === "tv") {
      navigate({ to: "/tv/$tvId", params: { tvId: String(post.tmdb_id) } });
    } else {
      navigate({
        to: "/movie/$movieId",
        params: { movieId: String(post.tmdb_id) },
      });
    }
  };

  return (
    <article className="group/post px-4 py-5 transition-colors hover:bg-white/[0.02] sm:px-6">
      <div className="flex gap-3 sm:gap-4">
        <Avatar className="size-11 shrink-0 ring-2 ring-border">
          <AvatarImage src={profile?.avatar_url ?? undefined} />
          <AvatarFallback className="text-sm">{initials}</AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1 space-y-3">
          {/* Autor */}
          <div className="flex items-start gap-2">
            <p className="min-w-0 flex-1 text-[15px] leading-snug">
              <span className="font-semibold">{profile?.display_name}</span>{" "}
              <span className="text-muted-foreground">
                {kind === "watched"
                  ? episodes.length > 1
                    ? t("assistiu {n} episódios", { n: episodes.length })
                    : episodes.length === 1
                      ? t("assistiu um episódio")
                      : t("assistiu")
                  : kind === "request_ready"
                    ? t("teve o pedido atendido")
                    : post.rating != null && post.rating > 0
                      ? t("avaliou")
                      : t("comentou")}
              </span>
              <span className="text-muted-foreground"> · </span>
              {/* Como no Twitter: a data leva para a página da publicação */}
              <Link
                to="/post/$postId"
                params={{ postId: post.id }}
                className="text-muted-foreground hover:underline"
              >
                <time dateTime={post.created_at} title={formatFullDate(post.created_at)}>
                  {formatRelative(post.created_at)}
                </time>
              </Link>
            </p>
            {isOwner && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="-mt-1 text-muted-foreground opacity-60 hover:bg-destructive/10 hover:text-destructive hover:opacity-100"
                onClick={() => deletePost.mutate(post.id)}
                disabled={deletePost.isPending}
                aria-label={t("Excluir publicação")}
                title={t("Excluir publicação")}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>

          {kind === "request_ready" && (
            <p className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-medium text-emerald-400">
              <PackageCheck className="size-4" />
              {t("Chegou! Já dá pra assistir.")}
            </p>
          )}

          {episodes.length > 0 && (
            <p className="text-sm text-muted-foreground">{episodeLabel(episodes)}</p>
          )}

          {kind === "watched" && isOwner && !(post.rating && post.rating > 0) && post.tmdb_id != null && (
            <QuickRate postId={post.id} tmdbId={post.tmdb_id} />
          )}

          {/* Texto */}
          {post.body &&
            (hasSpoiler ? (
              <button
                type="button"
                onClick={() => setSpoilerRevealed(true)}
                className="flex w-full items-center gap-2 rounded-lg border border-dashed border-destructive/40 bg-destructive/5 px-4 py-3 text-left transition-colors hover:bg-destructive/10"
              >
                <EyeOff className="size-4 shrink-0 text-destructive" />
                <span className="text-sm font-medium text-destructive">
                  {t("Contém spoiler — toque para revelar")}
                </span>
              </button>
            ) : (
              <ExpandableText text={post.body} />
            ))}

          {/* Filme anexado */}
          <button
            type="button"
            onClick={goToDetails}
            aria-label={t("Abrir detalhes de {title}", { title: post.title })}
            className="group/media relative block aspect-[16/8] w-full cursor-pointer overflow-hidden rounded-xl border border-white/10 bg-muted text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {backdropLoading ? (
              <div className="size-full animate-pulse bg-muted" />
            ) : backdropUrl ? (
              <img
                src={backdropUrl}
                alt=""
                loading="lazy"
                className="size-full object-cover transition-transform duration-700 group-hover/media:scale-[1.03]"
              />
            ) : (
              <img
                src={posterUrl(post.poster_path, "w342")}
                alt=""
                aria-hidden
                className="absolute inset-0 size-full scale-125 object-cover opacity-50 blur-2xl"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 flex items-end gap-3 p-4">
              {post.poster_path && (
                <img
                  src={posterUrl(post.poster_path, "w185")}
                  alt=""
                  loading="lazy"
                  className="hidden aspect-[2/3] w-14 shrink-0 rounded-md object-cover shadow-lg ring-1 ring-white/20 sm:block"
                />
              )}
              <div className="min-w-0">
                <p className="font-heading text-lg font-bold leading-tight text-white drop-shadow line-clamp-2 sm:text-xl">
                  {post.title}
                </p>
                {post.rating != null && post.rating > 0 && (
                  <div
                    className="mt-1.5 flex items-center gap-2"
                    aria-label={t("Nota {n} de 5", { n: post.rating })}
                  >
                    <div className="flex items-center gap-0.5" aria-hidden>
                      {[1, 2, 3, 4, 5].map((v) => (
                        <div key={v} className="relative">
                          <Star className="size-4 text-white/30" />
                          {post.rating! >= v - 0.5 && (
                            <div
                              className="absolute inset-0 overflow-hidden"
                              style={{ width: post.rating! >= v ? "100%" : "50%" }}
                            >
                              <Star className="size-4 fill-yellow-400 text-yellow-400" />
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                    <span className="text-sm font-semibold text-white/90 tabular-nums">
                      {post.rating.toFixed(1)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Actions */}
      <div className="-ml-2 mt-2 flex items-center gap-1 pl-14 sm:pl-[3.75rem]">
        <Button
          variant="ghost"
          size="sm"
          className={
            likes?.hasLiked
              ? "text-red-500 hover:bg-red-500/10 hover:text-red-500"
              : "text-muted-foreground hover:bg-red-500/10 hover:text-red-500"
          }
          onClick={() =>
            likes &&
            toggleLike.mutate({ postId: post.id, hasLiked: likes.hasLiked })
          }
          disabled={toggleLike.isPending}
          aria-pressed={likes?.hasLiked ?? false}
        >
          <Heart
            className={`size-4 transition-transform active:scale-125 ${likes?.hasLiked ? "fill-red-500" : ""}`}
          />
          <span className="tabular-nums">{likes?.count || 0}</span>
          <span className="sr-only">{t("curtidas")}</span>
        </Button>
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
        >
          <MessageCircle className="size-4" />
          <span className="tabular-nums">{comments?.length || 0}</span>
          <span className="sr-only">{t("comentários")}</span>
        </Button>
        <ReactionBar postId={post.id} />
        <div className="ml-auto flex items-center gap-1">
          {jellyfinId && JELLYFIN_URL && (
            <Button asChild variant="ghost" size="sm" className="text-muted-foreground hover:text-foreground">
              <a
                href={`${JELLYFIN_URL}/web/index.html#!/details?id=${jellyfinId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Play className="size-3.5 fill-current" />
                <span className="hidden sm:inline">{t("Assistir")}</span>
              </a>
            </Button>
          )}
          <ShareStoryButton
            title={post.title}
            posterPath={post.poster_path}
            rating={post.rating}
            body={post.body}
            userName={profile?.display_name ?? ""}
            avatarUrl={profile?.avatar_url ?? null}
          />
        </div>
      </div>

      {/* Likes summary */}
      {(likes?.count ?? 0) > 0 && (
        <Dialog>
          <DialogTrigger asChild>
            <button className="block pl-14 pt-1 text-left text-sm text-muted-foreground hover:text-foreground hover:underline sm:pl-[3.75rem]">
              {t("Curtido por")}{" "}
              <span className="font-semibold text-foreground">
                {likes!.users[0]?.display_name}
              </span>
              {likes!.count > 1 && (
                <>
                  {" "}
                  {t("e")}{" "}
                  <span className="font-semibold text-foreground">
                    {likes!.count - 1 === 1
                      ? t("outra pessoa")
                      : t("outras {n} pessoas", { n: likes!.count - 1 })}
                  </span>
                </>
              )}
            </button>
          </DialogTrigger>
          <DialogContent className="max-w-xs">
            <DialogHeader>
              <DialogTitle>{t("Curtidas")}</DialogTitle>
            </DialogHeader>
            <div className="space-y-3 max-h-60 overflow-y-auto">
              {likes!.users.map((u) => (
                <div key={u.user_id} className="flex items-center gap-3">
                  <Avatar className="size-8">
                    <AvatarImage src={u.avatar_url ?? undefined} />
                    <AvatarFallback className="text-xs">
                      {u.display_name
                        .split(" ")
                        .map((w: string) => w[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium">{u.display_name}</span>
                </div>
              ))}
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Comments */}
      {showComments && (
        <div className="mt-3 pl-14 sm:pl-[3.75rem]">
          <CommentsSection postId={post.id} comments={comments as any} />
        </div>
      )}
    </article>
  );
}

function ExpandableText({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const isLong = text.length > 200;

  return (
    <div className="text-[15px] leading-relaxed text-foreground/90">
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
