'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { PostopView } from '@/components/PostopView'
import { Empty, Notice, PageTitle, Spinner } from '@/components/ui'
import { backend, errorMessage } from '@/lib/backend'
import { STATUS, type PostopContent } from '@/lib/clinic'
import { formatDate, formatDateTime, useLang } from '@/lib/i18n'

type Request = {
  id: number
  status: string
  preferred_start: string | null
  travelers: number
  created_at: string
  packages: { title_en: string; title_es: string } | null
}
type Appointment = { id: number; request_id: number; scheduled_for: string; location: string; care_team: { role?: string }[] | Record<string, unknown>; farmaos_ref: string }
type Postop = { id: number; request_id: number; content: PostopContent; created_at: string }

export default function TripsPage() {
  const { tr, lang } = useLang()
  const [requests, setRequests] = useState<Request[] | null>(null)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [postops, setPostops] = useState<Postop[]>([])
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  const load = useCallback(async () => {
    const { user } = (await backend().auth.getSession()).data.session ?? {}
    const db = backend()
    // Staff can read every request; this page lists only the patient's own.
    const [r, a, p] = await Promise.all([
      db.from('package_requests').select('id, status, preferred_start, travelers, created_at, packages(title_en, title_es)').eq('owner_id', user?.id ?? '').order('created_at', { ascending: false }),
      db.from('clinic_appointments').select('id, request_id, scheduled_for, location, care_team, farmaos_ref').order('scheduled_for'),
      db.from('postop_summaries').select('id, request_id, content, created_at').eq('owner_id', user?.id ?? '').order('created_at', { ascending: false }),
    ])
    const failed = r.error ?? a.error ?? p.error
    if (failed) return setError(errorMessage(failed, lang))
    setRequests((r.data ?? []) as unknown as Request[])
    setAppointments((a.data ?? []) as Appointment[])
    setPostops((p.data ?? []) as Postop[])
  }, [lang])

  useEffect(() => {
    setSent(new URLSearchParams(window.location.search).get('sent') === '1')
    load()
  }, [load])

  async function cancel(id: number) {
    const { error } = await backend().from('package_requests').update({ status: 'cancelled' }).eq('id', id)
    if (error) return setError(errorMessage(error, lang))
    load()
  }

  return (
    <>
      <PageTitle
        title={tr('My trips', 'Mis viajes')}
        subtitle={tr('Your care package requests, appointments and the summaries your team sends back.', 'Sus solicitudes de paquetes, citas y los resúmenes que le envía su equipo.')}
        actions={<Link href="/clinic" className="btn">{tr('See packages', 'Ver paquetes')}</Link>}
      />
      {sent && <div className="mb-4"><Notice tone="ok">{tr('Request sent with your passport. The team will review it.', 'Solicitud enviada con su pasaporte. El equipo la revisará.')}</Notice></div>}
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      {requests === null ? (
        <Spinner />
      ) : requests.length === 0 ? (
        <Empty>{tr('No requests yet.', 'Aún no hay solicitudes.')}</Empty>
      ) : (
        <ul className="space-y-4">
          {requests.map((r) => {
            const status = STATUS[r.status] ?? STATUS.new
            const appts = appointments.filter((a) => a.request_id === r.id)
            const summaries = postops.filter((p) => p.request_id === r.id)
            return (
              <li key={r.id} className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold">{(lang === 'es' ? r.packages?.title_es : r.packages?.title_en) ?? '—'}</h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.style}`}>{status[lang]}</span>
                </div>
                <p className="text-sm text-slate-600">
                  {tr('Sent', 'Enviada')} {formatDateTime(r.created_at, lang)}
                  {r.preferred_start && ` · ${tr('preferred start', 'inicio preferido')} ${formatDate(r.preferred_start, lang)}`} · {r.travelers} {tr('traveler(s)', 'viajero(s)')}
                </p>
                {appts.map((a) => (
                  <div key={a.id} className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                    <strong>{tr('Appointment', 'Cita')}:</strong> {formatDateTime(a.scheduled_for, lang)} · {a.location}
                    <span className="ml-2 text-xs text-emerald-700">({tr('agenda ref.', 'ref. agenda')} {a.farmaos_ref})</span>
                  </div>
                ))}
                {summaries.map((s) => (
                  <details key={s.id} open className="rounded-xl border border-slate-200 p-3">
                    <summary className="cursor-pointer font-semibold">{tr('After-surgery summary', 'Resumen postoperatorio')} · {formatDate(s.created_at, lang)}</summary>
                    <div className="mt-3"><PostopView content={s.content} lang={lang} /></div>
                  </details>
                ))}
                {(r.status === 'new' || r.status === 'reviewing') && (
                  <button type="button" className="btn-danger" onClick={() => cancel(r.id)}>{tr('Cancel request', 'Cancelar solicitud')}</button>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
