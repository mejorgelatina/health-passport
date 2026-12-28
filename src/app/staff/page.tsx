'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PassportView } from '@/components/PassportView'
import { PostopView } from '@/components/PostopView'
import { AppHeader, Empty, Field, Footer, Notice, PageTitle, Spinner } from '@/components/ui'
import { aiCall, apiErrorMessage } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { backend, errorMessage } from '@/lib/backend'
import { STATUS, type PostopContent } from '@/lib/clinic'
import { farmaos } from '@/lib/farmaos'
import { formatDate, formatDateTime, useLang, type Lang } from '@/lib/i18n'
import type { PassportContent } from '@/lib/passport'

type Request = {
  id: number
  owner_id: string
  status: string
  preferred_start: string | null
  travelers: number
  message: string
  patient_language: Lang
  passport_snapshot: PassportContent & { published_at?: string }
  created_at: string
  packages: { title_en: string; title_es: string } | null
  doctors: { display_name: string } | null
}
type Appointment = { id: number; request_id: number; scheduled_for: string; location: string; care_team: { role: string; name: string }[]; farmaos_ref: string; notes: string }
type Postop = { id: number; request_id: number; content: PostopContent; created_at: string }

const ROLES: { key: string; en: string; es: string }[] = [
  { key: 'surgeon', en: 'Surgeon', es: 'Cirujano(a)' },
  { key: 'anesthesiologist', en: 'Anesthesiologist', es: 'Anestesiólogo(a)' },
  { key: 'nursing', en: 'Nursing', es: 'Enfermería' },
  { key: 'coordinator', en: 'Patient coordinator', es: 'Coordinador(a) de pacientes' },
]

export default function StaffPage() {
  const { tr, lang } = useLang()
  const { user, checking, isStaff } = useAuth()
  const [requests, setRequests] = useState<Request[] | null>(null)
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [postops, setPostops] = useState<Postop[]>([])
  const [selected, setSelected] = useState<number | null>(null)
  const [readLang, setReadLang] = useState<Lang>('es')
  const [filter, setFilter] = useState<string>('open')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const db = backend()
    const [r, a, p] = await Promise.all([
      db.from('package_requests').select('id, owner_id, status, preferred_start, travelers, message, patient_language, passport_snapshot, created_at, packages(title_en, title_es), doctors(display_name)').order('created_at', { ascending: false }).limit(100),
      db.from('clinic_appointments').select('id, request_id, scheduled_for, location, care_team, farmaos_ref, notes').order('scheduled_for'),
      db.from('postop_summaries').select('id, request_id, content, created_at').order('created_at', { ascending: false }),
    ])
    const failed = r.error ?? a.error ?? p.error
    if (failed) return setError(errorMessage(failed, lang))
    setRequests((r.data ?? []) as unknown as Request[])
    setAppointments((a.data ?? []) as Appointment[])
    setPostops((p.data ?? []) as Postop[])
  }, [lang])

  useEffect(() => {
    if (isStaff) load()
  }, [isStaff, load])

  useEffect(() => setReadLang(lang), [lang])

  if (checking) return <Shell><Spinner /></Shell>
  if (!user || !isStaff) {
    return (
      <Shell>
        <Notice tone="warn">{tr('This area is for the medical group’s team. Sign in with a staff account.', 'Esta área es para el equipo del grupo médico. Inicie sesión con una cuenta del equipo.')}</Notice>
      </Shell>
    )
  }

  const visible = (requests ?? []).filter((r) => (filter === 'open' ? !['completed', 'cancelled'].includes(r.status) : filter === 'all' ? true : r.status === filter))
  const current = requests?.find((r) => r.id === selected) ?? null

  async function setStatus(id: number, status: string) {
    const { error } = await backend().from('package_requests').update({ status }).eq('id', id)
    if (error) return setError(errorMessage(error, lang))
    load()
  }

  return (
    <Shell>
      <PageTitle
        title={tr('Requests inbox', 'Bandeja de solicitudes')}
        subtitle={tr('Each request arrives with the patient’s passport, readable in Spanish or English.', 'Cada solicitud llega con el pasaporte del paciente, legible en español o inglés.')}
      />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <aside className="space-y-3">
          <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label={tr('Filter', 'Filtro')}>
            <option value="open">{tr('Open', 'Abiertas')}</option>
            <option value="all">{tr('All', 'Todas')}</option>
            {Object.entries(STATUS).map(([key, s]) => <option key={key} value={key}>{s[lang]}</option>)}
          </select>
          {requests === null ? <Spinner /> : visible.length === 0 ? <Empty>{tr('No requests.', 'Sin solicitudes.')}</Empty> : (
            <ul className="space-y-2">
              {visible.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(r.id)}
                    className={`w-full rounded-xl border p-3 text-left text-sm ${selected === r.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:bg-slate-50'}`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{r.passport_snapshot?.patient?.name || '—'}</span>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${(STATUS[r.status] ?? STATUS.new).style}`}>{(STATUS[r.status] ?? STATUS.new)[lang]}</span>
                    </span>
                    <span className="mt-1 block text-slate-600">{(lang === 'es' ? r.packages?.title_es : r.packages?.title_en) ?? '—'}</span>
                    <span className="block text-xs text-slate-500">{formatDateTime(r.created_at, lang)} · {tr('speaks', 'habla')} {r.patient_language.toUpperCase()}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <section>
          {!current ? (
            <Empty>{tr('Choose a request.', 'Elija una solicitud.')}</Empty>
          ) : (
            <div className="space-y-6">
              <div className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">{current.passport_snapshot?.patient?.name || '—'}</h2>
                    <p className="text-sm text-slate-600">
                      {(lang === 'es' ? current.packages?.title_es : current.packages?.title_en) ?? '—'} · {current.travelers} {tr('traveler(s)', 'viajero(s)')}
                      {current.preferred_start && ` · ${tr('preferred start', 'inicio preferido')} ${formatDate(current.preferred_start, lang)}`}
                      {current.doctors?.display_name && ` · ${tr('doctor chosen', 'doctor elegido')}: ${current.doctors.display_name}`}
                    </p>
                  </div>
                  <label className="text-sm">
                    <span className="label">{tr('Status', 'Estado')}</span>
                    <select className="input" value={current.status} onChange={(e) => setStatus(current.id, e.target.value)}>
                      {Object.entries(STATUS).map(([key, s]) => <option key={key} value={key}>{s[lang]}</option>)}
                    </select>
                  </label>
                </div>
                {current.message && (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm">
                    <span className="label">{tr('Patient message (original language)', 'Mensaje del paciente (idioma original)')}</span>
                    {current.message}
                  </p>
                )}
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-bold">{tr('Health passport', 'Pasaporte de salud')}</h3>
                  <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5 text-xs font-bold">
                    {(['es', 'en'] as const).map((l) => (
                      <button key={l} type="button" aria-pressed={readLang === l} onClick={() => setReadLang(l)} className={`rounded-lg px-2.5 py-1 ${readLang === l ? 'bg-brand-600 text-white' : 'text-slate-600'}`}>
                        {l.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                {current.passport_snapshot?.sections ? <PassportView sections={current.passport_snapshot.sections} lang={readLang} /> : <Empty>—</Empty>}
                <p className="mt-2 text-xs text-slate-500">
                  {tr('Entered and translated by the patient, who reviewed it. Confirm critical data with the patient.', 'Capturado y traducido por el paciente, quien lo revisó. Confirme los datos críticos con el paciente.')}
                </p>
              </div>

              <Schedule request={current} appointments={appointments.filter((a) => a.request_id === current.id)} onDone={load} />
              <PostopWriter request={current} summaries={postops.filter((p) => p.request_id === current.id)} onDone={load} />
            </div>
          )}
        </section>
      </div>
    </Shell>
  )
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AppHeader area="staff" />
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
      <Footer />
    </>
  )
}

function Schedule({ request, appointments, onDone }: { request: Request; appointments: Appointment[]; onDone: () => void }) {
  const { tr, lang } = useLang()
  const [when, setWhen] = useState('')
  const [location, setLocation] = useState('Quirófano 2 · Hospital Demo')
  const [team, setTeam] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function book(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const careTeam = ROLES.map((r) => ({ role: r.key, name: (team[r.key] ?? '').trim().slice(0, 80) })).filter((m) => m.name)
    const scheduledFor = new Date(when).toISOString()
    const { ref } = await farmaos.book({ requestId: request.id, scheduledFor, location, procedure: request.packages?.title_es ?? '', careTeam })
    const { error } = await backend()
      .from('clinic_appointments')
      .insert({ request_id: request.id, scheduled_for: scheduledFor, location: location.slice(0, 200), care_team: careTeam, farmaos_ref: ref })
    if (!error && request.status !== 'scheduled') await backend().from('package_requests').update({ status: 'scheduled' }).eq('id', request.id)
    setBusy(false)
    if (error) return setError(errorMessage(error, lang))
    onDone()
  }

  async function remove(id: number) {
    await backend().from('clinic_appointments').delete().eq('id', id)
    onDone()
  }

  return (
    <div className="card space-y-3">
      <h3 className="font-bold">{tr('Schedule in Farmaos', 'Agendar en Farmaos')} <span className="demo-badge ml-1">demo</span></h3>
      {appointments.map((a) => (
        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm">
          <span>
            <strong>{formatDateTime(a.scheduled_for, lang)}</strong> · {a.location} · {a.care_team.map((m) => `${ROLES.find((r) => r.key === m.role)?.[lang] ?? m.role}: ${m.name}`).join(', ')}
            <span className="block text-xs text-emerald-700">{tr('Agenda ref.', 'Ref. agenda')} {a.farmaos_ref}</span>
          </span>
          <button type="button" className="btn-danger" onClick={() => remove(a.id)}>{tr('Remove', 'Quitar')}</button>
        </div>
      ))}
      <form onSubmit={book} className="grid gap-2 sm:grid-cols-2">
        <Field label={tr('Date and time', 'Fecha y hora')}><input className="input" type="datetime-local" required value={when} onChange={(e) => setWhen(e.target.value)} /></Field>
        <Field label={tr('Place', 'Lugar')}><input className="input" maxLength={200} value={location} onChange={(e) => setLocation(e.target.value)} /></Field>
        {ROLES.map((r) => (
          <Field key={r.key} label={tr(r.en, r.es)}>
            <input className="input" maxLength={80} placeholder={tr('Name (demo)', 'Nombre (demo)')} value={team[r.key] ?? ''} onChange={(e) => setTeam({ ...team, [r.key]: e.target.value })} />
          </Field>
        ))}
        <div className="sm:col-span-2">
          <button className="btn" disabled={busy || !when}>{busy ? tr('Booking…', 'Agendando…') : tr('Book in agenda', 'Agendar')}</button>
          <p className="mt-2 text-xs text-slate-500">{tr('Demo connector: no external system is called; a synthetic agenda reference is created.', 'Conector demo: no se llama a ningún sistema externo; se crea una referencia de agenda sintética.')}</p>
        </div>
        {error && <div className="sm:col-span-2"><Notice tone="error">{error}</Notice></div>}
      </form>
    </div>
  )
}

const POSTOP_FIELDS = [
  { key: 'procedure', en: 'Procedure', es: 'Procedimiento', rows: 1 },
  { key: 'summary', en: 'What was done', es: 'Qué se hizo', rows: 3 },
  { key: 'care_instructions', en: 'Care at home', es: 'Cuidados en casa', rows: 3 },
  { key: 'follow_up', en: 'Follow-up', es: 'Seguimiento', rows: 2 },
] as const

function PostopWriter({ request, summaries, onDone }: { request: Request; summaries: Postop[]; onDone: () => void }) {
  const { tr, lang } = useLang()
  const [writtenIn, setWrittenIn] = useState<Lang>('es')
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [translated, setTranslated] = useState<Record<string, string> | null>(null)
  const [missing, setMissing] = useState<string[]>([])
  const [reviewed, setReviewed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const target: Lang = writtenIn === 'es' ? 'en' : 'es'

  async function translate() {
    setBusy(true)
    setError('')
    try {
      const result = await aiCall<{ translations: Record<string, string>; missing?: string[] }>('/api/ai/translate', { from: writtenIn, to: target, texts: draft })
      setTranslated(result.translations)
      setMissing(result.missing ?? [])
    } catch (err) {
      setError(apiErrorMessage(err, lang))
      setTranslated({ ...draft })
      setMissing(Object.keys(draft))
    } finally {
      setBusy(false)
    }
  }

  async function send() {
    if (!translated) return
    const bi = (key: string) => {
      const original = (draft[key] ?? '').trim()
      const other = (translated[key] ?? '').trim()
      return writtenIn === 'es' ? { es: original, en: other } : { en: original, es: other }
    }
    const content: PostopContent = { written_in: writtenIn, procedure: bi('procedure'), summary: bi('summary'), care_instructions: bi('care_instructions'), follow_up: bi('follow_up') }
    const { error } = await backend().from('postop_summaries').insert({ request_id: request.id, owner_id: request.owner_id, content })
    if (error) return setError(errorMessage(error, lang))
    setDraft({})
    setTranslated(null)
    setReviewed(false)
    onDone()
  }

  return (
    <div className="card space-y-3">
      <h3 className="font-bold">{tr('After-surgery summary for the patient', 'Resumen postoperatorio para el paciente')}</h3>
      {summaries.map((s) => (
        <details key={s.id} className="rounded-xl border border-slate-200 p-3">
          <summary className="cursor-pointer text-sm font-semibold">{tr('Sent', 'Enviado')} {formatDateTime(s.created_at, lang)}</summary>
          <div className="mt-2"><PostopView content={s.content} lang={request.patient_language} /></div>
        </details>
      ))}
      <label className="block text-sm">
        <span className="label">{tr('I write in', 'Escribo en')}</span>
        <select className="input" value={writtenIn} onChange={(e) => (setWrittenIn(e.target.value as Lang), setTranslated(null))}>
          <option value="es">Español → English</option>
          <option value="en">English → Español</option>
        </select>
      </label>
      {POSTOP_FIELDS.map((f) => (
        <div key={f.key} className="grid gap-2 sm:grid-cols-2">
          <Field label={writtenIn === 'es' ? f.es : f.en}>
            <textarea className="input" rows={f.rows} maxLength={2000} value={draft[f.key] ?? ''} onChange={(e) => (setDraft({ ...draft, [f.key]: e.target.value }), setTranslated(null))} />
          </Field>
          {translated && (
            <Field label={`${target === 'es' ? f.es : f.en} (${target.toUpperCase()})`}>
              <textarea
                className={`input ${missing.includes(f.key) ? 'border-amber-400 bg-amber-50' : ''}`}
                rows={f.rows}
                maxLength={2000}
                value={translated[f.key] ?? ''}
                onChange={(e) => (setTranslated({ ...translated, [f.key]: e.target.value }), setMissing((m) => m.filter((k) => k !== f.key)))}
              />
            </Field>
          )}
        </div>
      ))}
      {!translated ? (
        <button type="button" className="btn" onClick={translate} disabled={busy || !Object.values(draft).some((v) => v.trim())}>
          {busy ? tr('Translating…', 'Traduciendo…') : tr(`Translate to ${target === 'en' ? 'English' : 'Spanish'}`, `Traducir al ${target === 'en' ? 'inglés' : 'español'}`)}
        </button>
      ) : (
        <>
          {missing.length > 0 && <Notice tone="warn">{tr('Translate the highlighted fields yourself (demo mode translates only demo sentences).', 'Traduzca usted los campos resaltados (el modo demo solo traduce frases de la demo).')}</Notice>}
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
            {tr('A team member reviewed the translation.', 'Un integrante del equipo revisó la traducción.')}
          </label>
          <button type="button" className="btn" disabled={!reviewed} onClick={send}>{tr('Send to the patient', 'Enviar al paciente')}</button>
        </>
      )}
      {error && <Notice tone="error">{error}</Notice>}
    </div>
  )
}
