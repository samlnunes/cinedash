import { createFileRoute } from '@tanstack/react-router'
import { YearReview } from '@/widgets/year-review'

export const Route = createFileRoute('/_protected/retrospectiva')({
  component: RetrospectivaPage,
})

function RetrospectivaPage() {
  return <YearReview />
}
