import { AppHeader, Footer } from '@/components/ui'
import { RequestPackage } from '@/components/RequestPackage'

export default async function PackagePage({ params }: PageProps<'/clinic/[slug]'>) {
  const { slug } = await params
  return (
    <>
      <AppHeader area="public" />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <RequestPackage slug={slug} />
      </main>
      <Footer />
    </>
  )
}
