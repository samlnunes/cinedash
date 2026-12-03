import { createFileRoute } from '@tanstack/react-router'
import { ExploreDashboard } from '@/widgets/discovery-dashboard'

export const Route = createFileRoute('/_protected/explore')({
  component: ExplorePage,
})

function ExplorePage() {
  return <ExploreDashboard />
}
