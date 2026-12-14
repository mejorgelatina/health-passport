'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Notice, PageTitle, Spinner } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { backend, errorMessage } from '@/lib/backend'
import { loadDemoPatient } from '@/lib/demo-seed'
import { formatDateTime, useLang } from '@/lib/i18n'

type Counts = { allergies: number; medications: number; contacts: number; passport: string | null; emergencyActive: boolean }
type Alert = { id: number; created_at: string; contacts: { name: string }[]; seen_at: string | null }

export default function Dashboard() {
  const { tr, lang } = useLang()
  const { user } = useAuth()
  const [counts, setCounts] = useState<Counts | null>(null)
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [error, setError] = useState('')
  const [seeding, setSeeding] = useState(false)
  const [seeded, setSeeded] = useState(false)

  const load = useCallback(async () => {
    const db = backend()
    const count = (table: string) => db.from(table).select('id', { count: 'exact', head: true })
    const [a, m, c, p, e, al] = await Promise.all([
      count('allergies'),
      count('medications'),
      count('emergency_contacts'),
      db.from('passports').select('created_at').order('created_at', { ascending: false }).limit(1).maybeSingle(),
      db.from('share_links').select('id').eq('kind', 'emergency').eq('active', true).is('revoked_at', null).limit(1),
      db.from('emergency_alerts').select('id, created_at, contacts, seen_at').is('seen_at', null).order('created_at', { ascending: false }).limit(5),
    ])
    const failed = [a, m, c, p, e, al].find((r) => r.error)
    if (failed?.error) return setError(errorMessage(failed.error, lang))
    setCounts({
      allergies: a.count ?? 0,
      medications: m.count ?? 0,
      contacts: c.count ?? 0,
      passport: (p.data as { created_at: string } | null)?.created_at ?? null,
      emergencyActive: (e.data ?? []).length > 0,
    })
    setAlerts((al.data ?? []) as Alert[])
  }, [lang])

  useEffect(() => {
    load()
  }, [load])

  async function seed() {
    setSeeding(true)
    setError('')
    try {
      await loadDemoPatient()
      setSeeded(true)
      await load()
    } catch (err) {
      setError(errorMessage(err as { code?: string }, lang))
    } finally {
      setSeeding(false)
    }
  }

  async function markSeen(id: number) {
    await backend().from('emergency_alerts').update({ seen_at: new Date().toISOString() }).eq('id', id)
    setAlerts((list) => list.filter((a) => a.id !== id))
  }

  const steps = counts
    ? [
        { done: counts.allergies + counts.medications > 0, href: '/app/profile', en: 'Fill in your health profile', es: 'Llene su perfil de salud' },
        { done: counts.contacts > 0, href: '/app/profile#contacts', en: 'Add an emergency contact', es: 'Agregue un contacto de emergencia' },
        { done: Boolean(counts.passport), href: '/app/passport', en: 'Publish your bilingual passport', es: 'Publique su pasaporte bilingüe' },
        { done: counts.emergencyActive, href: '/app/emergency', en: 'Turn on your emergency QR', es: 'Active su QR de emergencia' },
      ]
    : []

  return (
    <>
      <PageTitle
        title={tr(`Hello${user?.name ? `, ${user.name}` : ''}`, `Hola${user?.name ? `, ${user.name}` : ''}`)}
        subtitle={tr('Your health record, ready to travel.', 'Su expediente de salud, listo para viajar.')}
      />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}

      {alerts.length > 0 && (
        <section className="mb-6 space-y-2" aria-label={tr('Emergency alerts', 'Alertas de emergencia')}>
          {alerts.map((alert) => (
            <div key={alert.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
              <span>
                <strong>{tr('Your emergency QR was scanned', 'Se escaneó su QR de emergencia')}</strong> · {formatDateTime(alert.created_at, lang)}.{' '}
                {tr('Contacts to notify (simulated in this demo): ', 'Contactos a avisar (simulado en esta demo): ')}
                {alert.contacts.map((c) => c.name).join(', ') || '—'}
              </span>
              <button type="button" className="btn-ghost px-3 py-1" onClick={() => markSeen(alert.id)}>
                {tr('Got it', 'Entendido')}
              </button>
            </div>
          ))}
        </section>
      )}

      {!counts ? (
        <Spinner label={tr('Loading…', 'Cargando…')} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
          <section className="card">
            <h2 className="font-bold">{tr('Get ready', 'Prepárese')}</h2>
            <ol className="mt-4 space-y-2">
              {steps.map((step, i) => (
                <li key={step.href}>
                  <Link href={step.href} className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 hover:bg-slate-50">
                    <span
                      aria-hidden
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${step.done ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'}`}
                    >
                      {step.done ? '✓' : i + 1}
                    </span>
                    <span className={step.done ? 'text-slate-500 line-through' : 'font-medium'}>{tr(step.en, step.es)}</span>
                    <span className="sr-only">{step.done ? tr('(done)', '(hecho)') : ''}</span>
                  </Link>
                </li>
              ))}
            </ol>
            {counts.passport && (
              <p className="mt-4 text-sm text-slate-500">
                {tr('Last passport published', 'Último pasaporte publicado')}: {formatDateTime(counts.passport, lang)}
              </p>
            )}
          </section>

          <aside className="space-y-4">
            <div className="card">
              <h2 className="font-bold">{tr('Try the demo patient', 'Pruebe la paciente de demostración')}</h2>
              <p className="mt-1 text-sm text-slate-600">
                {tr(
                  'Load “Sarah Thompson”, a made-up patient, into this account to explore every feature. It replaces the lists in this account.',
                  'Cargue a “Sarah Thompson”, una paciente inventada, en esta cuenta para explorar todo. Reemplaza las listas de esta cuenta.',
                )}
              </p>
              <button type="button" className="btn mt-3" onClick={seed} disabled={seeding}>
                {seeding ? tr('Loading…', 'Cargando…') : tr('Load demo patient', 'Cargar paciente demo')}
              </button>
              {seeded && <p className="mt-2 text-sm text-emerald-700">{tr('Done. Open your profile.', 'Listo. Abra su perfil.')}</p>}
            </div>
            <Link href="/clinic" className="card block hover:border-brand-200">
              <h2 className="font-bold">{tr('Planning surgery in Mexico?', '¿Planea una cirugía en México?')}</h2>
              <p className="mt-1 text-sm text-slate-600">{tr('See all-inclusive care packages (demo).', 'Vea paquetes de atención todo incluido (demo).')}</p>
            </Link>
          </aside>
        </div>
      )}
    </>
  )
}
