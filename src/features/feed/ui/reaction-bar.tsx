import { useState } from "react";
import { SmilePlus } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { t } from "@/shared/i18n";
import { REACTIONS, usePostReactions, useToggleReaction } from "../hooks/use-engagement";

/**
 * Reações rápidas: as já usadas aparecem como chips com contagem;
 * o botão de carinha abre as 5 opções. Tocar de novo tira a reação.
 */
export function ReactionBar({ postId }: { postId: string }) {
  const [open, setOpen] = useState(false);
  const { data } = usePostReactions(postId);
  const toggle = useToggleReaction();
  const used = data?.filter((r) => r.count > 0) ?? [];

  const react = (emoji: (typeof REACTIONS)[number]) => {
    const mine = data?.find((r) => r.emoji === emoji)?.mine ?? false;
    toggle.mutate({ postId, emoji, mine });
    setOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center gap-1">
      {used.map((r) => (
        <button
          key={r.emoji}
          type="button"
          onClick={() => react(r.emoji)}
          disabled={toggle.isPending}
          aria-pressed={r.mine}
          title={r.names.filter(Boolean).join(", ")}
          className={`inline-flex h-7 items-center gap-1 rounded-full border px-2 text-sm transition-colors ${
            r.mine
              ? "border-white/40 bg-white/15"
              : "border-white/10 bg-white/[0.04] hover:bg-white/10"
          }`}
        >
          <span aria-hidden>{r.emoji}</span>
          <span className="tabular-nums text-xs text-muted-foreground">{r.count}</span>
        </button>
      ))}
      <div className="relative">
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label={t("Reagir")}
          title={t("Reagir")}
        >
          <SmilePlus className="size-4" />
        </Button>
        {open && (
          <div
            role="menu"
            className="absolute bottom-full left-0 z-20 mb-1 flex gap-0.5 rounded-full border bg-popover p-1 shadow-xl"
          >
            {REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                role="menuitem"
                onClick={() => react(emoji)}
                className="flex size-9 items-center justify-center rounded-full text-xl transition-transform hover:scale-125 hover:bg-white/10"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
