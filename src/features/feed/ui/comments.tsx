import { useCallback, useState } from "react";
import { ArrowUp, CornerDownRight, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/avatar";
import { useAuthStore } from "@/features/auth";
import { t } from "@/shared/i18n";
import { useAddComment, useAllProfiles, useDeleteComment } from "../hooks/use-feed";
import { MentionInput } from "./mention-input";

export interface CommentData {
  id: string;
  user_id: string;
  body: string;
  parent_id?: string | null;
  created_at: string;
  profiles: { display_name: string; avatar_url: string | null } | null;
}

type PostKind = "manual" | "watched" | "request_ready" | "digest";

/** Puxa-conversa de um toque, conforme o tipo do post. Preenche o campo; a pessoa ajusta e envia. */
function starters(kind: PostKind, isOwner: boolean): string[] {
  if (isOwner) return [];
  if (kind === "watched") return [t("E aí, curtiu?"), t("Vale a pena?"), t("Também quero ver")];
  if (kind === "request_ready") return [t("Bora assistir!"), t("Esse é bom demais"), t("Depois conta o que achou")];
  return [t("Concordo!"), t("Discordo total"), t("Fiquei com vontade de ver")];
}

function initialsOf(name: string | undefined | null) {
  return (name ?? "?")
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function shortRelative(dateStr: string): string {
  const min = Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000);
  if (min < 1) return t("agora");
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  const w = Math.floor(d / 7);
  if (d < 365) return `${w}sem`;
  return `${Math.floor(d / 365)}a`;
}

/** Texto do comentário com as @menções destacadas. */
function CommentBody({ text }: { text: string }) {
  const { data: profiles } = useAllProfiles();
  const names = (profiles?.map((p) => p.display_name) ?? []).sort((a, b) => b.length - a.length);
  const parts: { text: string; mention: boolean }[] = [];
  let rest = text;
  while (rest.length > 0) {
    const at = rest.indexOf("@");
    if (at === -1) {
      parts.push({ text: rest, mention: false });
      break;
    }
    if (at > 0) {
      parts.push({ text: rest.slice(0, at), mention: false });
      rest = rest.slice(at);
    }
    const matched = names.find((n) => rest.slice(1).startsWith(n));
    if (matched) {
      parts.push({ text: `@${matched}`, mention: true });
      rest = rest.slice(1 + matched.length);
    } else {
      parts.push({ text: "@", mention: false });
      rest = rest.slice(1);
    }
  }
  return (
    <span className="whitespace-pre-line break-words text-[15px] leading-snug">
      {parts.map((p, i) =>
        p.mention ? (
          <span key={i} className="font-semibold text-sky-400">
            {p.text}
          </span>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </span>
  );
}

function Bubble({
  comment,
  postAuthorId,
  small,
  onReply,
  onDelete,
}: {
  comment: CommentData;
  postAuthorId: string;
  small?: boolean;
  onReply?: () => void;
  onDelete?: () => void;
}) {
  const p = comment.profiles;
  const isAuthor = comment.user_id === postAuthorId;
  return (
    <div className="flex gap-2.5 animate-in fade-in slide-in-from-bottom-1 duration-300">
      <Avatar className={`${small ? "size-7" : "size-8"} shrink-0 ring-1 ring-white/10`}>
        <AvatarImage src={p?.avatar_url ?? undefined} />
        <AvatarFallback className="text-[10px]">{initialsOf(p?.display_name)}</AvatarFallback>
      </Avatar>
      <div className="min-w-0 max-w-[85%]">
        <div
          className={`inline-block rounded-2xl rounded-tl-md px-3.5 py-2 ${
            isAuthor ? "bg-white/[0.11] ring-1 ring-white/15" : "bg-white/[0.06]"
          }`}
        >
          <p className="flex items-center gap-1.5 text-[13px] font-semibold leading-tight">
            {p?.display_name}
            {isAuthor && (
              <span className="rounded-full bg-white px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-black">
                {t("autor")}
              </span>
            )}
          </p>
          <CommentBody text={comment.body} />
        </div>
        <div className="mt-0.5 flex items-center gap-3 pl-3 text-xs text-muted-foreground">
          <time dateTime={comment.created_at}>{shortRelative(comment.created_at)}</time>
          {onReply && (
            <button type="button" onClick={onReply} className="font-semibold hover:text-foreground">
              {t("Responder")}
            </button>
          )}
          {onDelete && (
            <button type="button" onClick={onDelete} className="hover:text-destructive">
              {t("Excluir")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Conversa do post. Fechada: mostra os 2 comentários mais recentes (ou o puxa-conversa).
 * Aberta: a conversa toda, com respostas encaixadas, e o campo de comentário.
 */
export function CommentsBlock({
  postId,
  postAuthorId,
  kind,
  comments,
  open,
  onOpen,
  focusInput,
}: {
  postId: string;
  postAuthorId: string;
  kind: PostKind;
  comments: CommentData[] | undefined;
  open: boolean;
  onOpen: () => void;
  /** Foca o campo ao abrir (quando a pessoa clicou para comentar). */
  focusInput?: boolean;
}) {
  const userId = useAuthStore((s) => s.user?.id);
  const me = useAuthStore((s) => s.profile);
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<{ id: string; name: string } | null>(null);
  const [mentioned, setMentioned] = useState<Set<string>>(new Set());
  const addComment = useAddComment();
  const deleteComment = useDeleteComment();

  const all = comments ?? [];
  const top = all.filter((c) => !c.parent_id);
  const replies = new Map<string, CommentData[]>();
  for (const c of all) {
    if (c.parent_id) replies.set(c.parent_id, [...(replies.get(c.parent_id) ?? []), c]);
  }
  const iCommented = all.some((c) => c.user_id === userId);
  const chips = iCommented ? [] : starters(kind, userId === postAuthorId);

  const handleMention = useCallback((id: string) => setMentioned((prev) => new Set(prev).add(id)), []);

  const submit = () => {
    if (!text.trim()) return;
    addComment.mutate({ postId, body: text.trim(), parentId: replyTo?.id, mentionedUserIds: [...mentioned] });
    setText("");
    setReplyTo(null);
    setMentioned(new Set());
  };

  const startWith = (s: string) => {
    setText(s + " ");
    onOpen();
  };

  /* ---------- fechado: prévia ---------- */
  if (!open) {
    if (all.length === 0) {
      return chips.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => startWith(c)}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
            >
              {c}
            </button>
          ))}
        </div>
      ) : null;
    }
    const preview = top.slice(-2);
    return (
      <div className="mt-3 space-y-2.5">
        {top.length > 2 && (
          <button type="button" onClick={onOpen} className="text-sm font-medium text-muted-foreground hover:text-foreground">
            {t("Ver os {n} comentários", { n: all.length })}
          </button>
        )}
        {preview.map((c) => (
          <div key={c.id}>
            <Bubble comment={c} postAuthorId={postAuthorId} small />
            {(replies.get(c.id)?.length ?? 0) > 0 && (
              <button
                type="button"
                onClick={onOpen}
                className="ml-10 mt-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                <CornerDownRight className="size-3.5" />
                {replies.get(c.id)!.length === 1
                  ? t("1 resposta")
                  : t("{n} respostas", { n: replies.get(c.id)!.length })}
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={onOpen}
          className="flex w-full items-center gap-2.5 rounded-full py-1 text-left text-sm text-muted-foreground hover:text-foreground"
        >
          <Avatar className="size-7 ring-1 ring-white/10">
            <AvatarImage src={me?.avatar_url ?? undefined} />
            <AvatarFallback className="text-[10px]">{initialsOf(me?.display_name)}</AvatarFallback>
          </Avatar>
          {t("Escrever comentário...")}
        </button>
      </div>
    );
  }

  /* ---------- aberto: conversa toda ---------- */
  return (
    <div className="mt-4 space-y-4">
      {top.map((c) => {
        const rs = replies.get(c.id) ?? [];
        return (
          <div key={c.id}>
            <Bubble
              comment={c}
              postAuthorId={postAuthorId}
              onReply={() => setReplyTo({ id: c.id, name: c.profiles?.display_name ?? "" })}
              onDelete={c.user_id === userId ? () => deleteComment.mutate({ commentId: c.id, postId }) : undefined}
            />
            {rs.length > 0 && (
              <div className="relative ml-4 mt-2 space-y-2.5 pl-7">
                {/* linha que liga as respostas ao comentário */}
                <span aria-hidden className="absolute left-0 top-0 h-[calc(100%-1.25rem)] w-5 rounded-bl-2xl border-b border-l border-white/15" />
                {rs.map((r) => (
                  <Bubble
                    key={r.id}
                    comment={r}
                    postAuthorId={postAuthorId}
                    small
                    onReply={() => setReplyTo({ id: c.id, name: r.profiles?.display_name ?? "" })}
                    onDelete={r.user_id === userId ? () => deleteComment.mutate({ commentId: r.id, postId }) : undefined}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}

      {chips.length > 0 && !text && (
        <div className="flex flex-wrap gap-1.5 pl-10">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setText(c + " ")}
              className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-muted-foreground transition-colors hover:border-white/25 hover:text-foreground"
            >
              {c}
            </button>
          ))}
        </div>
      )}

      <div>
        {replyTo && (
          <div className="mb-1.5 ml-10 flex items-center gap-1.5 text-xs text-muted-foreground">
            <CornerDownRight className="size-3.5" />
            {t("Respondendo a")} <strong className="text-foreground">{replyTo.name}</strong>
            <button type="button" onClick={() => setReplyTo(null)} className="ml-1 hover:text-foreground" aria-label={t("Cancelar")}>
              <X className="size-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2.5">
          <Avatar className="size-8 shrink-0 ring-1 ring-white/10">
            <AvatarImage src={me?.avatar_url ?? undefined} />
            <AvatarFallback className="text-[10px]">{initialsOf(me?.display_name)}</AvatarFallback>
          </Avatar>
          <div className="flex flex-1 items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] pl-1 pr-1 focus-within:border-white/30">
            <MentionInput
              value={text}
              onChange={setText}
              onKeyDown={(e) => e.key === "Enter" && submit()}
              onMention={handleMention}
              autoFocus={focusInput}
              placeholder={replyTo ? t("Responder {name}...", { name: replyTo.name }) : t("Escrever comentário...")}
              className="h-10 border-0 bg-transparent text-base shadow-none focus-visible:ring-0 dark:bg-transparent sm:text-sm"
            />
            <button
              type="button"
              onClick={submit}
              disabled={!text.trim() || addComment.isPending}
              aria-label={t("Enviar")}
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-black transition-opacity disabled:opacity-30"
            >
              <ArrowUp className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
