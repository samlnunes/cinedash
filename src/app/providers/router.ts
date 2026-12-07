import { createRouter } from '@tanstack/react-router'
import { routeTree } from '../../routeTree.gen'
import { NotFound } from '@/shared/ui/not-found'

export const router = createRouter({
  routeTree,
  defaultPreload: 'intent',
  scrollRestoration: true,
  // Transição suave entre páginas (o pôster clicado vira o banner do detalhe)
  defaultViewTransition: true,
  defaultNotFoundComponent: NotFound,
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
