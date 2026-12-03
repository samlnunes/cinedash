import { Link } from '@tanstack/react-router'
import { t } from '@/shared/i18n'

/** Tela de rota inexistente (404). */
export function NotFound() {
  return (
    <main className="relative grid min-h-[100svh] place-items-center overflow-hidden bg-background px-6 text-foreground">
      {/* "404" enorme ao fundo, só textura */}
      <span
        aria-hidden
        className="pointer-events-none absolute select-none font-black leading-none tracking-tighter text-foreground/[0.04] text-[42vw] sm:text-[32vw]"
      >
        404
      </span>
      <div className="relative max-w-xl text-center">
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
          {t('Erro 404')}
        </p>
        <h1 className="mt-4 text-4xl font-bold tracking-tight sm:text-6xl">{t('Perdeu o rumo?')}</h1>
        <p className="mt-5 text-lg text-muted-foreground sm:text-xl">
          {t('Essa página não existe ou saiu de cartaz. Tem muita coisa boa te esperando no início.')}
        </p>
        <Link
          to="/"
          className="mt-9 inline-flex h-12 items-center rounded-md bg-foreground px-8 text-base font-semibold text-background transition-opacity hover:opacity-85"
        >
          {t('Ir para o início')}
        </Link>
      </div>
    </main>
  )
}
