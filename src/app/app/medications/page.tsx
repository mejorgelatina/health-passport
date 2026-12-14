'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PhotoPicker } from '@/components/PhotoPicker'
import { AssistNotice, Empty, Field, Notice, PageTitle, Spinner } from '@/components/ui'
import { aiCall, apiErrorMessage } from '@/lib/api'
import { backend, errorMessage } from '@/lib/backend'
import { code } from '@/lib/passport'
import { useLang } from '@/lib/i18n'

type Med = { id: number; name: string; dose: string; frequency: string; times: string[]; route: string; instructions: string; active: boolean; source: string }
type Proposed = { name: string; strength: string; dose: string; frequency: string; suggested_times: string[]; route: string; duration: string; instructions: string; uncertain: string[] }
type ScanResult = { demo?: boolean; readable: boolean; medications: Proposed[]; prescriber: string; date: string; plain_summary: string; warnings: string[] }
type Draft = { keep: boolean; name: string; dose: string; frequency: string; times: string; route: string; instructions: string; uncertain: string[] }

const ROUTES = ['oral', 'topical', 'injection', 'inhaled', 'sublingual', 'other']
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/

const parseTimes = (value: string) =>
  value
    .split(/[,\s]+/)
    .map((t) => t.trim())
    .filter((t) => TIME.test(t))
    .slice(0, 12)

export default function MedicationsPage() {
  const { tr, lang } = useLang()
  const [meds, setMeds] = useState<Med[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await backend().from('medications').select('id, name, dose, frequency, times, route, instructions, active, source').order('id')
    if (error) setError(errorMessage(error, lang))
    else setMeds((data ?? []) as Med[])
  }, [lang])

  useEffect(() => {
    load()
  }, [load])

  async function toggle(med: Med) {
    const { error } = await backend().from('medications').update({ active: !med.active }).eq('id', med.id)
    if (error) return setError(errorMessage(error, lang))
    load()
  }
  async function remove(med: Med) {
    const { error } = await backend().from('medications').delete().eq('id', med.id)
    if (error) return setError(errorMessage(error, lang))
    load()
  }

  const schedule = (meds ?? [])
    .filter((m) => m.active)
    .flatMap((m) => m.times.map((time) => ({ time, med: m })))
    .sort((a, b) => a.time.localeCompare(b.time))

  return (
    <>
      <PageTitle
        title={tr('Medications', 'Medicamentos')}
        subtitle={tr('Add them by hand or from a photo of your prescription. Nothing is saved until you confirm it.', 'Agréguelos a mano o desde una foto de su receta. Nada se guarda hasta que usted lo confirme.')}
      />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <PrescriptionScan onSaved={load} />
          <section className="card">
            <h2 className="font-bold">{tr('My medications', 'Mis medicamentos')}</h2>
            <div className="mt-3">
              {meds === null ? (
                <Spinner />
              ) : meds.length === 0 ? (
                <Empty>{tr('No medications yet.', 'Aún no hay medicamentos.')}</Empty>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {meds.map((m) => (
                    <li key={m.id} className={`flex flex-wrap items-start justify-between gap-3 py-3 ${m.active ? '' : 'opacity-60'}`}>
                      <div className="min-w-0 text-sm">
                        <p className="font-semibold">
                          {m.name} {m.dose && <span className="font-normal text-slate-600">· {m.dose}</span>}
                          {m.source === 'prescription_scan' && <span className="chip ml-2">{tr('from prescription', 'de receta')}</span>}
                        </p>
                        <p className="text-slate-600">{[m.frequency, m.times.join(', '), code(m.route, lang), m.instructions].filter(Boolean).join(' · ')}</p>
                      </div>
                      <div className="flex gap-2">
                        <button type="button" className="btn-ghost px-3 py-1.5" onClick={() => toggle(m)}>
                          {m.active ? tr('Mark as stopped', 'Marcar suspendido') : tr('Taking it again', 'Lo tomo de nuevo')}
                        </button>
                        <button type="button" className="btn-danger" onClick={() => remove(m)}>{tr('Delete', 'Eliminar')}</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <ManualAdd onSaved={load} />
          </section>
        </div>
        <aside className="card h-fit">
          <h2 className="font-bold">{tr('Today’s schedule', 'Horario de hoy')}</h2>
          {schedule.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">{tr('Add times to your medications to see them here.', 'Agregue horarios a sus medicamentos para verlos aquí.')}</p>
          ) : (
            <ol className="mt-3 space-y-2">
              {schedule.map(({ time, med }) => (
                <li key={`${med.id}-${time}`} className="flex gap-3 text-sm">
                  <span className="w-14 shrink-0 font-mono font-semibold text-brand-700">{time}</span>
                  <span>{med.name} <span className="text-slate-500">{med.dose}</span></span>
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
    </>
  )
}

function ManualAdd({ onSaved }: { onSaved: () => void }) {
  const { tr, lang } = useLang()
  const [form, setForm] = useState({ name: '', dose: '', frequency: '', times: '', route: 'oral', instructions: '' })
  const [error, setError] = useState('')
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })

  async function add(event: FormEvent) {
    event.preventDefault()
    setError('')
    const { error } = await backend()
      .from('medications')
      .insert({ ...form, name: form.name.trim(), times: parseTimes(form.times), source: 'manual' })
    if (error) return setError(errorMessage(error, lang))
    setForm({ name: '', dose: '', frequency: '', times: '', route: 'oral', instructions: '' })
    onSaved()
  }

  return (
    <form onSubmit={add} className="mt-5 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-3">
      <h3 className="text-sm font-semibold sm:col-span-3">{tr('Add by hand', 'Agregar a mano')}</h3>
      <Field label={tr('Name and strength', 'Nombre y concentración')}><input className="input" required maxLength={200} value={form.name} onChange={set('name')} /></Field>
      <Field label={tr('Dose', 'Dosis')}><input className="input" maxLength={120} value={form.dose} onChange={set('dose')} placeholder={tr('1 tablet', '1 tableta')} /></Field>
      <Field label={tr('How often', 'Cada cuánto')}><input className="input" maxLength={200} value={form.frequency} onChange={set('frequency')} /></Field>
      <Field label={tr('Times (HH:MM)', 'Horas (HH:MM)')}><input className="input" value={form.times} onChange={set('times')} placeholder="08:00, 20:00" /></Field>
      <Field label={tr('Route', 'Vía')}>
        <select className="input" value={form.route} onChange={set('route')}>
          {ROUTES.map((r) => <option key={r} value={r}>{code(r, lang)}</option>)}
        </select>
      </Field>
      <Field label={tr('Instructions', 'Indicaciones')}><input className="input" maxLength={1000} value={form.instructions} onChange={set('instructions')} /></Field>
      <div className="sm:col-span-3"><button className="btn">{tr('Add medication', 'Agregar medicamento')}</button></div>
      {error && <div className="sm:col-span-3"><Notice tone="error">{error}</Notice></div>}
    </form>
  )
}

function PrescriptionScan({ onSaved }: { onSaved: () => void }) {
  const { tr, lang } = useLang()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [drafts, setDrafts] = useState<Draft[]>([])
  const [confirmed, setConfirmed] = useState(false)
  const [saved, setSaved] = useState(false)

  async function read(image: string) {
    setBusy(true)
    setError('')
    setResult(null)
    setSaved(false)
    setConfirmed(false)
    try {
      const output = await aiCall<ScanResult>('/api/ai/prescription', { image, language: lang })
      setResult(output)
      setDrafts(
        output.medications.map((m) => ({
          keep: true,
          name: [m.name, m.strength].filter(Boolean).join(' '),
          dose: m.dose,
          frequency: [m.frequency, m.duration].filter(Boolean).join(' · '),
          times: m.suggested_times.join(', '),
          route: ROUTES.includes(m.route) ? m.route : 'other',
          instructions: m.instructions,
          uncertain: m.uncertain,
        })),
      )
    } catch (err) {
      setError(apiErrorMessage(err, lang))
    } finally {
      setBusy(false)
    }
  }

  const update = (index: number, patch: Partial<Draft>) => setDrafts((list) => list.map((d, i) => (i === index ? { ...d, ...patch } : d)))

  async function save() {
    const rows = drafts
      .filter((d) => d.keep && d.name.trim())
      .map((d) => ({
        name: d.name.trim().slice(0, 200),
        dose: d.dose.slice(0, 120),
        frequency: d.frequency.slice(0, 200),
        times: parseTimes(d.times),
        route: d.route,
        instructions: d.instructions.slice(0, 1000),
        source: 'prescription_scan',
      }))
    if (rows.length === 0) return
    const { error } = await backend().from('medications').insert(rows)
    if (error) return setError(errorMessage(error, lang))
    setSaved(true)
    setResult(null)
    onSaved()
  }

  const flagged = (d: Draft, field: string) => (d.uncertain.some((u) => u.toLowerCase().includes(field)) ? 'border-amber-400 bg-amber-50' : '')

  return (
    <section className="card">
      <h2 className="font-bold">{tr('Read a prescription photo', 'Leer foto de receta')}</h2>
      <p className="mt-1 text-sm text-slate-600">{tr('The photo is read and discarded; it is not stored.', 'La foto se lee y se descarta; no se guarda.')}</p>
      <div className="mt-3"><PhotoPicker onPhoto={read} busy={busy} /></div>
      {busy && <div className="mt-3"><Spinner label={tr('Reading the prescription…', 'Leyendo la receta…')} /></div>}
      {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
      {saved && <div className="mt-3"><Notice tone="ok">{tr('Saved to your medications.', 'Guardado en sus medicamentos.')}</Notice></div>}
      {result && (
        <div className="mt-4 space-y-4">
          <AssistNotice demo={result.demo} />
          {!result.readable ? (
            <Notice tone="warn">{tr('This photo could not be read as a prescription. Try a sharper photo or add the medications by hand.', 'No se pudo leer esta foto como receta. Intente con una foto más nítida o agréguelos a mano.')}</Notice>
          ) : (
            <>
              {result.plain_summary && <p className="rounded-xl bg-slate-50 p-3 text-sm">{result.plain_summary}</p>}
              {result.warnings.length > 0 && (
                <ul className="list-disc pl-5 text-sm text-amber-800">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              )}
              <ul className="space-y-3">
                {drafts.map((d, i) => (
                  <li key={i} className="rounded-xl border border-slate-200 p-3">
                    <label className="mb-2 flex items-center gap-2 text-sm font-semibold">
                      <input type="checkbox" checked={d.keep} onChange={(e) => update(i, { keep: e.target.checked })} />
                      {tr('Keep this medication', 'Conservar este medicamento')}
                    </label>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <Field label={tr('Name and strength', 'Nombre y concentración')}><input className={`input ${flagged(d, 'name')} ${flagged(d, 'strength')}`} value={d.name} onChange={(e) => update(i, { name: e.target.value })} /></Field>
                      <Field label={tr('Dose', 'Dosis')}><input className={`input ${flagged(d, 'dose')}`} value={d.dose} onChange={(e) => update(i, { dose: e.target.value })} /></Field>
                      <Field label={tr('How often', 'Cada cuánto')}><input className={`input ${flagged(d, 'frequency')}`} value={d.frequency} onChange={(e) => update(i, { frequency: e.target.value })} /></Field>
                      <Field label={tr('Times (HH:MM)', 'Horas (HH:MM)')}><input className="input" value={d.times} onChange={(e) => update(i, { times: e.target.value })} /></Field>
                      <Field label={tr('Route', 'Vía')}>
                        <select className="input" value={d.route} onChange={(e) => update(i, { route: e.target.value })}>
                          {ROUTES.map((r) => <option key={r} value={r}>{code(r, lang)}</option>)}
                        </select>
                      </Field>
                      <Field label={tr('Instructions', 'Indicaciones')}><input className={`input ${flagged(d, 'instructions')}`} value={d.instructions} onChange={(e) => update(i, { instructions: e.target.value })} /></Field>
                    </div>
                    {d.uncertain.length > 0 && (
                      <p className="mt-2 text-xs text-amber-800">{tr('Hard to read, please check: ', 'Difícil de leer, revíselo: ')}{d.uncertain.join(', ')}</p>
                    )}
                  </li>
                ))}
              </ul>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                {tr('I checked every line against my prescription.', 'Revisé cada línea contra mi receta.')}
              </label>
              <button type="button" className="btn" disabled={!confirmed || !drafts.some((d) => d.keep)} onClick={save}>
                {tr('Save confirmed medications', 'Guardar medicamentos confirmados')}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
