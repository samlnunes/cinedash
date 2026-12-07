import { createFileRoute } from '@tanstack/react-router'
import { LibraryDashboard } from '@/widgets/library-dashboard'

export const Route = createFileRoute('/_protected/library')({
  component: LibraryPage,
})

function LibraryPage() {
  return <LibraryDashboard />
}
