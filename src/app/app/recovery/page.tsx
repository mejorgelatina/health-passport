import { RecoveryView } from '@/components/RecoveryView'

// Server-rendered on demand, not statically prerendered. The page's own data
// is fetched client-side after mount either way (per-patient, behind auth),
// so this changes nothing the patient sees — it only keeps this page out of
// the build's static-artifact deny-list routing rule, which has a length cap
// the edge enforces (confirmed: a rule over roughly 2048 chars is rejected at
// deploy with OUTPUT_DIRECTORY_NOT_FOUND / "routingRules.routes[N].path").
export const dynamic = 'force-dynamic'

export default function RecoveryPage() {
  return <RecoveryView />
}
