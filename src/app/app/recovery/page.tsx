'use client'

import { useCallback, useEffect, useState } from 'react'
import { Empty, Notice, PageTitle, Spinner } from '@/components/ui'
import { backend, errorMessage } from '@/lib/backend'
import { SPECIALTY } from '@/lib/clinic'
import { APPROX_MXN_PER_USD, formatCurrency, useLang } from '@/lib/i18n'

type RecoveryItem = {
  id: number
  specialty: string
  name_en: string
  name_es: string
  why_en: string
  why_es: string
  typical_price_mxn: number | null
  is_demo: boolean
}
type Pharmacy = {
  id: number
  name: string
  address: string
  phone: string
  hours_en: string
  hours_es: string
  is_demo: boolean
}

export default function RecoveryPage() {
  const { tr, lang } = useLang()
  const [specialty, setSpecialty] = useState<string | null | undefined>(undefined)
  const [items, setItems] = useState<RecoveryItem[] | null>(null)
  const [pharmacies, setPharmacies] = useState<Pharmacy[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { user } = (await backend().auth.getSession()).data.session ?? {}
    const db = backend()
    const [req, ph] = await Promise.all([
      db
        .from('package_requests')
        .select('packages(specialty)')
        .eq('owner_id', user?.id ?? '')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      db.from('nearby_pharmacies').select('id, name, address, phone, hours_en, hours_es, is_demo').order('sort'),
    ])
    if (ph.error) return setError(errorMessage(ph.error, lang))
    setPharmacies((ph.data ?? []) as Pharmacy[])
    const found = (req.data as unknown as { packages: { specialty: string } | null } | null)?.packages?.specialty ?? null
    setSpecialty(found)
  }, [lang])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (specialty === undefined) return
    backend()
      .from('recovery_items')
      .select('id, specialty, name_en, name_es, why_en, why_es, typical_price_mxn, is_demo')
      .eq('specialty', specialty ?? '__none__')
      .order('sort')
      .then(({ data, error }) => (error ? setError(errorMessage(error, lang)) : setItems((data ?? []) as RecoveryItem[])))
  }, [specialty, lang])

  return (
    <>
      <PageTitle
        title={tr('Recovery finder', 'Qué necesito y dónde encontrarlo')}
        subtitle={tr(
          'What people usually need during recovery, and real pharmacies near your care team — not a live price search across every pharmacy chain.',
          'Lo que la gente suele necesitar en recuperación, y farmacias reales cerca de tu equipo médico — no una búsqueda en vivo entre todas las cadenas.',
        )}
      />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}

      <section className="mb-8">
        <h2 className="mb-3 text-lg font-bold">{tr('What you may need', 'Lo que podrías necesitar')}</h2>
        {specialty === undefined || items === null ? (
          <Spinner />
        ) : specialty === null ? (
          <Empty>{tr('Send a package request first so we know what to suggest.', 'Primero envía una solicitud de paquete para saber qué sugerirte.')}</Empty>
        ) : items.length === 0 ? (
          <Empty>{tr('Nothing suggested yet for your procedure.', 'Aún no hay sugerencias para tu procedimiento.')}</Empty>
        ) : (
          <>
            <p className="mb-3 text-xs text-slate-500">
              {tr('For', 'Para')} {SPECIALTY[specialty]?.[lang] ?? specialty}. {tr('Prices are approximate, entered by the care team — not a live quote from any pharmacy.', 'Los precios son aproximados, capturados por el equipo médico — no es una cotización en vivo de ninguna farmacia.')}
            </p>
            <ul className="space-y-2">
              {items.map((it) => (
                <li key={it.id} className="card flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    <span className="flex items-center gap-2 font-semibold">
                      {lang === 'es' ? it.name_es : it.name_en}
                      {it.is_demo && <span className="demo-badge">{tr('demo', 'demo')}</span>}
                    </span>
                    <span className="block text-slate-600">{lang === 'es' ? it.why_es : it.why_en}</span>
                  </span>
                  {it.typical_price_mxn != null && (
                    <span className="text-right text-sm font-semibold">
                      {formatCurrency(it.typical_price_mxn, 'MXN', lang)}
                      <span className="block text-xs font-normal text-slate-500">
                        ≈ {formatCurrency(it.typical_price_mxn / APPROX_MXN_PER_USD, 'USD', lang)} {tr('approx.', 'aprox.')}
                      </span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-bold">{tr('Pharmacies near your care team', 'Farmacias cerca de tu equipo médico')}</h2>
        {pharmacies === null ? (
          <Spinner />
        ) : pharmacies.length === 0 ? (
          <Empty>—</Empty>
        ) : (
          <ul className="space-y-2">
            {pharmacies.map((p) => (
              <li key={p.id} className="card text-sm">
                <span className="flex items-center gap-2 font-semibold">
                  {p.name}
                  {p.is_demo && <span className="demo-badge">{tr('demo', 'demo')}</span>}
                </span>
                {p.address && <span className="block text-slate-600">{p.address}</span>}
                {p.phone && <span className="block text-slate-600">{p.phone}</span>}
                <span className="block text-xs text-slate-500">{lang === 'es' ? p.hours_es : p.hours_en}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
