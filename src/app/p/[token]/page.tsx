import type { Metadata } from 'next'
import { SharedCard } from '@/components/SharedCard'

export const metadata: Metadata = { title: 'Shared passport', robots: { index: false, follow: false } }

export default async function Page({ params }: PageProps<'/p/[token]'>) {
  const { token } = await params
  return <SharedCard token={token} kind="passport" />
}
