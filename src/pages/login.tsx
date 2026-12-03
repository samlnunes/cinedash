import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore, LoginForm } from '@/features/auth'

export const Route = createFileRoute('/login')({
  beforeLoad: () => {
    const { isAuthenticated } = useAuthStore.getState()
    if (isAuthenticated()) {
      throw redirect({ to: '/dashboard' })
    }
  },
  component: LoginPage,
})

function LoginPage() {
  return (
    <LoginForm />
  )
}
