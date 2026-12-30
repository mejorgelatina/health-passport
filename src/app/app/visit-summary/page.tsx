import { VisitSummaryView } from '@/components/VisitSummaryView'

// Server-rendered on demand, not statically prerendered — see
// src/app/app/recovery/page.tsx for why: this keeps the combined
// static-artifact deny-route rule under the edge's length cap.
export const dynamic = 'force-dynamic'

export default function VisitSummaryPage() {
  return <VisitSummaryView />
}
