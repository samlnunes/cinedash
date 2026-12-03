import { createFileRoute, redirect } from '@tanstack/react-router'

// Endereço antigo do início: mantém links e favoritos funcionando.
export const Route = createFileRoute('/_protected/dashboard')({
  beforeLoad: () => {
    throw redirect({ to: '/', replace: true })
  },
})
