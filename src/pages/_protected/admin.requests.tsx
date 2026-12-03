import { createFileRoute, redirect } from '@tanstack/react-router'
import { useAuthStore } from '@/features/auth'
import { AdminRequestsDashboard } from '@/widgets/admin-requests'

export const Route = createFileRoute('/_protected/admin/requests')({
  beforeLoad: async () => {
    // No refresh o perfil (com o papel de admin) ainda pode estar carregando.
    const { user, profile, fetchProfile } = useAuthStore.getState()
    if (user && !profile) await fetchProfile(user.id)
    if (!useAuthStore.getState().isAdmin()) {
      throw redirect({ to: '/' })
    }
  },
  component: AdminRequestsPage,
})

function AdminRequestsPage() {
  return <AdminRequestsDashboard />
}
