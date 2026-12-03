import { createFileRoute } from '@tanstack/react-router'
import { DiscoveryDashboard } from '@/widgets/discovery-dashboard'

// Início na raiz do site (o layout _protected manda para /login sem sessão).
export const Route = createFileRoute('/_protected/')({
  component: DashboardPage,
})

function DashboardPage() {
  return <DiscoveryDashboard />
}
