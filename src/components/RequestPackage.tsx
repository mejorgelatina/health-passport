'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { Field, Notice, Spinner } from './ui'
import { useAuth } from '@/lib/auth'
import { backend, errorMessage } from '@/lib/backend'
import { DOCTOR_COLUMNS, PACKAGE_COLUMNS, type Doctor, type Package } from '@/lib/clinic'
import { formatDateTime, formatMoney, useLang } from '@/lib/i18n'
import { latestPassport, SECTION_KEYS, SECTION_LABEL, type PassportContent, type SectionKey } from '@/lib/passport'

export function RequestPackage({ slug }: { slug: string }) {
  const { tr, lang } = useLang()
  const { user, checking } = useAuth()
  const router = useRouter()
  const [pkg, setPkg] = useState<Package | null | undefined>(undefined)
  const [doctors, setDoctors] = useState<Doctor[] | null>(null)
  const [doctorId, setDoctorId] = useState<number | null>(null)
  const [passport, setPassport] = useState<{ content: PassportContent; created_at: string } | null | undefined>(undefined)
  const [fields, setFields] = useState<SectionKey[]>(SECTION_KEYS)
  const [start, setStart] = useState('')
  const [travelers, setTravelers] = useState('1')
  const [message, setMessage] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    backend()
      .from('packages')
      .select(PACKAGE_COLUMNS)
      .eq('slug', slug)
      .maybeSingle()
      .then(({ data }) => setPkg((data as Package | null) ?? null))
  }, [slug])

  useEffect(() => {
    if (!pkg) return
    backend()
      .from('package_doctors')
      .select(`doctors ( ${DOCTOR_COLUMNS} )`)
      .eq('package_id', pkg.id)
      .then(({ data }) => {
        const list = ((data ?? []) as unknown as { doctors: Doctor }[]).map((row) => row.doctors).filter(Boolean)
        setDoctors(list)
        if (list.length === 1) setDoctorId(list[0].id)
      })
  }, [pkg])

  useEffect(() => {
    if (user) latestPassport().then(setPassport, () => setPassport(null))
  }, [user])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!pkg || !passport) return
    setBusy(true)
    setError('')
    const sections = Object.fromEntries(Object.entries(passport.content.sections).filter(([key]) => fields.includes(key as SectionKey)))
    const { error } = await backend()
      .from('package_requests')
      .insert({
        package_id: pkg.id,
        doctor_id: doctorId,
        preferred_start: start || null,
        travelers: Number(travelers),
        message: message.trim().slice(0, 2000),
        patient_language: lang,
        passport_snapshot: { ...passport.content, sections, published_at: passport.created_at },
      })
    setBusy(false)
    if (error) return setError(errorMessage(error, lang))
    router.push('/app/trips?sent=1')
  }

  if (pkg === undefined) return <Spinner />
  if (pkg === null) return <Notice tone="error">{tr('This package does not exist.', 'Este paquete no existe.')}</Notice>

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
      <section className="card h-fit">
        <p className="demo-badge mb-2">{tr('Demo package', 'Paquete demo')}</p>
        <h1 className="text-2xl font-bold">{lang === 'es' ? pkg.title_es : pkg.title_en}</h1>
        <p className="mt-2 text-sm text-slate-600">{lang === 'es' ? pkg.summary_es : pkg.summary_en}</p>
        <ul className="mt-3 space-y-1 text-sm">
          {(lang === 'es' ? pkg.includes_es : pkg.includes_en).map((i) => <li key={i}>✓ {i}</li>)}
        </ul>
        <p className="mt-4 text-2xl font-extrabold">{formatMoney(Number(pkg.price_usd), lang)} <span className="text-sm font-normal text-slate-500">USD · {tr('demo price', 'precio demo')}</span></p>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <h2 className="label mb-2">{tr('Doctors who perform this procedure', 'Doctores que realizan este procedimiento')}</h2>
          {doctors === null ? (
            <Spinner />
          ) : doctors.length === 0 ? (
            <p className="text-sm text-slate-500">{tr('No doctor assigned to this package yet.', 'Aún no hay un doctor asignado a este paquete.')}</p>
          ) : (
            <ul className="space-y-2">
              {doctors.map((d) => (
                <li key={d.id}>
                  <label className={`block cursor-pointer rounded-xl border p-3 text-sm ${doctorId === d.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200'}`}>
                    <span className="flex items-start gap-2">
                      <input type="radio" name="doctor" className="mt-1" checked={doctorId === d.id} onChange={() => setDoctorId(d.id)} />
                      <span>
                        <span className="flex items-center gap-2 font-semibold">
                          {d.display_name}
                          {d.is_demo && <span className="demo-badge">{tr('demo', 'demo')}</span>}
                        </span>
                        {d.credential_label && <span className="block text-xs text-slate-500">{d.credential_label}</span>}
                        <ul className="mt-1 list-inside list-disc text-xs text-slate-600">
                          {(lang === 'es' ? d.certifications_es : d.certifications_en).map((c) => <li key={c}>{c}</li>)}
                        </ul>
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="card">
        <h2 className="text-lg font-bold">{tr('One request, everything included', 'Una solicitud, todo incluido')}</h2>
        {checking ? (
          <Spinner />
        ) : !user ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm text-slate-600">{tr('Sign in to send your request with your health passport.', 'Inicie sesión para enviar su solicitud con su pasaporte de salud.')}</p>
            <Link href={`/login?next=${encodeURIComponent(`/clinic/${slug}`)}`} className="btn">{tr('Sign in', 'Iniciar sesión')}</Link>
          </div>
        ) : passport === undefined ? (
          <Spinner />
        ) : !passport ? (
          <div className="mt-3 space-y-3">
            <Notice tone="warn">{tr('Publish your health passport first: the team receives it with your request.', 'Primero publique su pasaporte de salud: el equipo lo recibe con su solicitud.')}</Notice>
            <Link href="/app/passport" className="btn">{tr('Go to my passport', 'Ir a mi pasaporte')}</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={tr('Preferred start date', 'Fecha de inicio preferida')}>
                <input className="input" type="date" value={start} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setStart(e.target.value)} />
              </Field>
              <Field label={tr('Travelers (you included)', 'Viajeros (usted incluido)')}>
                <select className="input" value={travelers} onChange={(e) => setTravelers(e.target.value)}>
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}
                </select>
              </Field>
            </div>
            <Field label={tr('Message for the team', 'Mensaje para el equipo')}>
              <textarea className="input" rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
            </Field>
            <fieldset>
              <legend className="label">{tr('Passport sections to send', 'Secciones del pasaporte a enviar')}</legend>
              <p className="mb-2 text-xs text-slate-500">
                {tr('Passport published', 'Pasaporte publicado')} {formatDateTime(passport.created_at, lang)}. {tr('The team can read it in Spanish or English.', 'El equipo puede leerlo en español o inglés.')}
              </p>
              <div className="flex flex-wrap gap-2">
                {SECTION_KEYS.map((key) => (
                  <label key={key} className={`cursor-pointer rounded-xl border px-3 py-1.5 text-sm ${fields.includes(key) ? 'border-brand-500 bg-brand-50' : 'border-slate-300 text-slate-500'}`}>
                    <input type="checkbox" className="sr-only" checked={fields.includes(key)} onChange={() => setFields((f) => (f.includes(key) ? f.filter((k) => k !== key) : [...f, key]))} />
                    {fields.includes(key) ? '✓ ' : ''}{SECTION_LABEL[key][lang]}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              {tr('I agree to share the selected sections with this medical group’s team.', 'Acepto compartir las secciones elegidas con el equipo de este grupo médico.')}
            </label>
            {doctors !== null && doctors.length > 0 && !doctorId && (
              <Notice tone="warn">{tr('Choose a doctor above before sending your request.', 'Elija un doctor arriba antes de enviar su solicitud.')}</Notice>
            )}
            {error && <Notice tone="error">{error}</Notice>}
            <button className="btn" disabled={!consent || busy || (doctors !== null && doctors.length > 0 && !doctorId)}>
              {busy ? tr('Sending…', 'Enviando…') : tr('Send request', 'Enviar solicitud')}
            </button>
          </form>
        )}
      </section>
    </div>
  )
}
