'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Empty, Notice, PageTitle, Spinner } from '@/components/ui'
import { backend, errorMessage } from '@/lib/backend'
import { SPECIALTY } from '@/lib/clinic'
import { APPROX_MXN_PER_USD, formatCurrency, formatDate, useLang } from '@/lib/i18n'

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
type ReportedPrice = { id: number; item_id: number | null; pharmacy_id: number | null; price_mxn: number; reported_at: string }

export default function RecoveryPage() {
  const { tr, lang } = useLang()
  const [specialty, setSpecialty] = useState<string | null | undefined>(undefined)
  const [items, setItems] = useState<RecoveryItem[] | null>(null)
  const [pharmacies, setPharmacies] = useState<Pharmacy[] | null>(null)
  const [reports, setReports] = useState<ReportedPrice[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { user } = (await backend().auth.getSession()).data.session ?? {}
    const db = backend()
    const [req, ph, rp] = await Promise.all([
      db
        .from('package_requests')
        .select('packages(specialty)')
        .eq('owner_id', user?.id ?? '')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      db.from('nearby_pharmacies').select('id, name, address, phone, hours_en, hours_es, is_demo').order('sort'),
      db.from('reported_prices').select('id, item_id, pharmacy_id, price_mxn, reported_at').order('reported_at', { ascending: false }),
    ])
    const failed = ph.error ?? rp.error
    if (failed) return setError(errorMessage(failed, lang))
    setPharmacies((ph.data ?? []) as Pharmacy[])
    setReports((rp.data ?? []) as ReportedPrice[])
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
          'What people usually need during recovery, real pharmacies near your care team, and what other patients actually paid — not a live price search across every pharmacy chain.',
          'Lo que la gente suele necesitar en recuperación, farmacias reales cerca de tu equipo médico, y lo que otros pacientes pagaron de verdad — no una búsqueda en vivo entre todas las cadenas.',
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
              {tr('For', 'Para')} {SPECIALTY[specialty]?.[lang] ?? specialty}. {tr('Staff prices are approximate, not a live quote. Patient-reported prices are what real patients said they paid.', 'Los precios del equipo son aproximados, no una cotización en vivo. Los precios reportados por pacientes son lo que de verdad pagaron.')}
            </p>
            <ul className="space-y-2">
              {items.map((it) => (
                <RecoveryItemRow key={it.id} item={it} pharmacies={pharmacies ?? []} reports={reports.filter((r) => r.item_id === it.id)} onReported={load} />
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

function RecoveryItemRow({
  item,
  pharmacies,
  reports,
  onReported,
}: {
  item: RecoveryItem
  pharmacies: Pharmacy[]
  reports: ReportedPrice[]
  onReported: () => void
}) {
  const { tr, lang } = useLang()
  const [open, setOpen] = useState(false)
  const [price, setPrice] = useState('')
  const [pharmacyId, setPharmacyId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const avg = reports.length ? reports.reduce((sum, r) => sum + Number(r.price_mxn), 0) / reports.length : null

  async function submit(event: FormEvent) {
    event.preventDefault()
    const value = Number(price)
    if (!(value > 0)) return
    setBusy(true)
    setError('')
    const { error } = await backend()
      .from('reported_prices')
      .insert({ item_id: item.id, pharmacy_id: pharmacyId ? Number(pharmacyId) : null, price_mxn: value })
    setBusy(false)
    if (error) return setError(errorMessage(error, lang))
    setPrice('')
    setOpen(false)
    onReported()
  }

  return (
    <li className="card space-y-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <span className="flex items-center gap-2 font-semibold">
            {lang === 'es' ? item.name_es : item.name_en}
            {item.is_demo && <span className="demo-badge">{tr('demo', 'demo')}</span>}
          </span>
          <span className="block text-slate-600">{lang === 'es' ? item.why_es : item.why_en}</span>
        </span>
        <span className="text-right">
          {item.typical_price_mxn != null && (
            <span className="block text-sm font-semibold">
              {formatCurrency(item.typical_price_mxn, 'MXN', lang)}
              <span className="block text-xs font-normal text-slate-500">
                ≈ {formatCurrency(item.typical_price_mxn / APPROX_MXN_PER_USD, 'USD', lang)} {tr('approx. (staff)', 'aprox. (equipo)')}
              </span>
            </span>
          )}
          {avg != null && (
            <span className="block text-xs font-semibold text-emerald-700">
              {tr('Patients paid', 'Pacientes pagaron')} ≈ {formatCurrency(avg, 'MXN', lang)} ({reports.length})
            </span>
          )}
        </span>
      </div>

      {!open ? (
        <button type="button" className="text-xs font-semibold text-brand-700 underline" onClick={() => setOpen(true)}>
          {tr('I bought this — report what I paid', 'Yo compré esto — reportar lo que pagué')}
        </button>
      ) : (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2 border-t border-slate-200 pt-2">
          <label className="text-xs">
            <span className="label">{tr('Price (MXN)', 'Precio (MXN)')}</span>
            <input className="input" type="number" min="1" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} />
          </label>
          <label className="text-xs">
            <span className="label">{tr('Pharmacy (optional)', 'Farmacia (opcional)')}</span>
            <select className="input" value={pharmacyId} onChange={(e) => setPharmacyId(e.target.value)}>
              <option value="">{tr('Not listed', 'No está en la lista')}</option>
              {pharmacies.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <button type="submit" className="btn" disabled={busy}>{busy ? tr('Saving…', 'Guardando…') : tr('Save', 'Guardar')}</button>
          <button type="button" className="text-xs text-slate-500 underline" onClick={() => setOpen(false)}>{tr('Cancel', 'Cancelar')}</button>
        </form>
      )}
      {error && <Notice tone="error">{error}</Notice>}
      {reports.length > 0 && (
        <p className="text-xs text-slate-400">
          {tr('Most recent report', 'Reporte más reciente')}: {formatDate(reports[0].reported_at, lang)}
        </p>
      )}
    </li>
  )
}
