import type { MouseEvent } from 'react'

/** Nome da imagem que "voa" do card até o banner da página de detalhes. */
export const HERO_TRANSITION = 'hero-media'

/**
 * No clique de um card, marca a imagem dele para a transição entre páginas:
 * ela cresce e vira o banner do filme/série (View Transitions; sem suporte, nada muda).
 */
export function markHeroTransition(e: MouseEvent<HTMLElement>) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
  claimHero(e.currentTarget.querySelector('img'))
}

/** Dá o nome da transição a este elemento (e tira de quem tinha: nomes repetidos cancelam a animação). */
export function claimHero(el: HTMLElement | null | undefined) {
  if (!el) return
  document.querySelectorAll<HTMLElement>('*').forEach((x) => {
    if (x !== el && x.style.viewTransitionName === HERO_TRANSITION) x.style.viewTransitionName = ''
  })
  el.style.viewTransitionName = HERO_TRANSITION
}
