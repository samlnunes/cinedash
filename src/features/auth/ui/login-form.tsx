import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { getTrendingMovies } from "@/entities/movie/api/movie.api";
import { posterUrl } from "@/shared/api/tmdb/client";
import { useAuthStore } from "../model/auth.store";
import { t } from "@/shared/i18n";

const LOGO_LIGHT = "https://www.slntech.com.br/logo-light.svg";

export function LoginForm() {
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setLoading(true);
    const result = await signInWithGoogle();

    if (result.error) {
      setAuthError(result.error);
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-svh w-full overflow-hidden bg-black text-white">
      <PosterWall />

      {/* Vinhetas: escurece o mural e dá leitura ao cartão */}
      <div className="pointer-events-none absolute inset-0 bg-black/55" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.35)_0%,rgba(0,0,0,0.85)_70%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black to-transparent" />

      <header className="relative z-10 px-6 pt-6 sm:px-[4%] sm:pt-8">
        <img src={LOGO_LIGHT} alt="sln" className="h-7 sm:h-8" />
      </header>

      <main className="relative z-10 flex min-h-[calc(100svh-6rem)] items-center justify-center px-5 pb-16">
        <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-700">
          <div className="rounded-2xl border border-white/10 bg-black/55 px-7 py-10 shadow-[0_40px_120px_-30px_rgba(0,0,0,1)] backdrop-blur-xl sm:px-10 sm:py-12">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-white/50">
              CineDash
            </p>
            <h1 className="mt-3 font-heading text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              {t("Seu cinema,")}
              <br />
              {t("do seu jeito.")}
            </h1>
            <p className="mt-4 text-[15px] leading-relaxed text-white/65">
              {t(
                "Filmes e séries do servidor, pedidos e o que a turma está vendo, tudo num lugar só.",
              )}
            </p>

            {authError && (
              <p
                role="alert"
                className="mt-6 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-200"
              >
                {authError}
              </p>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="mt-8 flex h-12 w-full items-center justify-center gap-3 rounded-lg bg-white text-[15px] font-semibold text-black shadow-lg transition hover:bg-white/90 active:scale-[0.99] disabled:cursor-wait disabled:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            >
              {loading ? (
                <Loader2 className="size-5 animate-spin" />
              ) : (
                <GoogleIcon />
              )}
              {loading ? t("Redirecionando…") : t("Entrar com Google")}
            </button>

            <p className="mt-6 text-center text-xs text-white/40">
              {t("Acesso apenas para convidados do servidor.")}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}

/** Três faixas de pôsteres em alta, deslizando devagar em sentidos alternados. */
function PosterWall() {
  const { data } = useQuery({
    queryKey: ["login-poster-wall"],
    queryFn: async () => {
      const [a, b] = await Promise.all([getTrendingMovies(1), getTrendingMovies(2)]);
      return [...a.results, ...b.results].filter((m) => m.poster_path);
    },
    staleTime: 1000 * 60 * 60,
  });

  const posters = data ?? [];
  if (posters.length < 9) return <div className="absolute inset-0 bg-neutral-950" />;

  const third = Math.ceil(posters.length / 3);
  const rows = [0, 1, 2].map((r) => posters.slice(r * third, r * third + third));

  return (
    <div
      aria-hidden
      className="absolute inset-0 flex -rotate-6 scale-125 flex-col justify-center gap-4 animate-in fade-in duration-1000"
    >
      {rows.map((row, r) => (
        <div key={r} className="flex overflow-hidden">
          <div
            className="animate-poster-marquee flex shrink-0 gap-4 pr-4"
            style={
              {
                "--marquee-duration": `${150 + r * 40}s`,
                animationDirection: r % 2 ? "reverse" : "normal",
              } as React.CSSProperties
            }
          >
            {/* Duplicado para o loop não ter emenda */}
            {[...row, ...row].map((m, i) => (
              <img
                key={`${m.id}-${i}`}
                src={posterUrl(m.poster_path, "w342")}
                alt=""
                loading="lazy"
                className="aspect-[2/3] w-32 shrink-0 rounded-lg object-cover sm:w-40 lg:w-48"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg className="size-5" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}
