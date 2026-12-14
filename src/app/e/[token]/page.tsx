import type { Metadata } from 'next'
import { SharedCard } from '@/components/SharedCard'

export const metadata: Metadata = { title: 'Emergency card', robots: { index: false, follow: false } }

export default async function Page({ params }: PageProps<'/e/[token]'>) {
  const { token } = await params
  return <SharedCard token={token} kind="emergency" />
}
