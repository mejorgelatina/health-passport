'use client'

import { useEffect, useState } from 'react'
import { ShareLinks } from '@/components/ShareLinks'
import { PageTitle } from '@/components/ui'
import { latestPassport } from '@/lib/passport'
import { useLang } from '@/lib/i18n'

export default function EmergencyPage() {
  const { tr } = useLang()
  const [hasPassport, setHasPassport] = useState(true)

  useEffect(() => {
    latestPassport().then((p) => setHasPassport(Boolean(p)), () => setHasPassport(false))
  }, [])

  return (
    <>
      <PageTitle
        title={tr('Emergency QR', 'QR de emergencia')}
        subtitle={tr(
          'Print it or keep it on your phone’s lock screen. You choose what it shows, and you can switch it off at any moment. Whoever scans it can read it in English or Spanish.',
          'Imprímalo o téngalo en la pantalla de bloqueo. Usted elige qué muestra y puede apagarlo en cualquier momento. Quien lo escanee puede leerlo en inglés o español.',
        )}
        actions={<button type="button" className="btn-ghost no-print" onClick={() => window.print()}>{tr('Print', 'Imprimir')}</button>}
      />
      <ShareLinks kind="emergency" hasPassport={hasPassport} />
    </>
  )
}
