import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { PostCard, usePost } from "@/features/feed";
import { t } from "@/shared/i18n";

export const Route = createFileRoute("/_protected/post/$postId")({
  component: PostPage,
});

function PostPage() {
  const { postId } = Route.useParams();
  const { data: post, isLoading } = usePost(postId);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <Link
        to="/feed"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Feed
      </Link>

      <div className="overflow-hidden rounded-2xl border bg-card/60">
        {isLoading ? (
          <div className="h-64 animate-pulse bg-muted/40" />
        ) : post ? (
          <PostCard post={post as any} defaultShowComments />
        ) : (
          <div className="flex flex-col items-center gap-4 px-6 py-20 text-center">
            <span className="flex size-16 items-center justify-center rounded-full bg-muted">
              <MessageSquare className="size-8 text-muted-foreground" />
            </span>
            <p className="text-base text-muted-foreground">
              {t("Essa publicação não existe mais.")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
