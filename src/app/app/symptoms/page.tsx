import { SymptomsView } from '@/components/SymptomsView'

// Server-rendered on demand, not statically prerendered — see recovery/page.tsx
// for why: this keeps the page out of the build's static-artifact deny-list
// rule, which hit the edge's length cap once this page and /app/recovery were
// both added as static pages.
export const dynamic = 'force-dynamic'

export default function SymptomsPage() {
  return <SymptomsView />
}
