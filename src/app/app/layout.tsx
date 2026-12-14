'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { AppHeader, Footer, Spinner } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'

export default function PatientLayout({ children }: LayoutProps<'/app'>) {
  const { user, checking } = useAuth()
  const { tr } = useLang()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!checking && !user) router.replace(`/login?next=${encodeURIComponent(pathname ?? '/app')}`)
  }, [checking, user, router, pathname])

  return (
    <>
      <AppHeader area="patient" />
      <main className="mx-auto max-w-6xl px-4 py-8">
        {user ? children : <Spinner label={tr('Checking sign-in…', 'Verificando sesión…')} />}
      </main>
      <Footer />
    </>
  )
}
