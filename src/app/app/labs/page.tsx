'use client'

import { useCallback, useEffect, useState } from 'react'
import { PhotoPicker } from '@/components/PhotoPicker'
import { AssistNotice, Empty, Notice, PageTitle, Spinner } from '@/components/ui'
import { aiCall, apiErrorMessage } from '@/lib/api'
import { backend, errorMessage } from '@/lib/backend'
import { code } from '@/lib/passport'
import { formatDate, useLang } from '@/lib/i18n'

type Lab = {
  id?: number
  taken_on: string | null
  lab_name: string
  test_name: string
  value_text: string
  value_num: number | null
  unit: string
  ref_low: number | null
  ref_high: number | null
  ref_text: string
  flag: string
  explanation_en: string
  explanation_es: string
}
type ScanResult = {
  demo?: boolean
  readable: boolean
  lab_name: string
  taken_on: string
  results: Omit<Lab, 'id' | 'taken_on' | 'lab_name'>[]
  summary_en: string
  summary_es: string
  see_doctor_soon: boolean
  warnings: string[]
}

const FLAG_STYLE: Record<string, string> = {
  low: 'bg-sky-100 text-sky-800',
  normal: 'bg-emerald-100 text-emerald-800',
  high: 'bg-amber-100 text-amber-900',
  abnormal: 'bg-amber-100 text-amber-900',
  unknown: 'bg-slate-100 text-slate-700',
}

export default function LabsPage() {
  const { tr, lang } = useLang()
  const [labs, setLabs] = useState<Lab[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const { data, error } = await backend()
      .from('lab_results')
      .select('id, taken_on, lab_name, test_name, value_text, value_num, unit, ref_low, ref_high, ref_text, flag, explanation_en, explanation_es')
      .order('taken_on', { ascending: false, nullsFirst: false })
      .order('id')
    if (error) setError(errorMessage(error, lang))
    else setLabs((data ?? []) as Lab[])
  }, [lang])

  useEffect(() => {
    load()
  }, [load])

  async function remove(id?: number) {
    const { error } = await backend().from('lab_results').delete().eq('id', id)
    if (error) return setError(errorMessage(error, lang))
    load()
  }

  return (
    <>
      <PageTitle
        title={tr('Lab results', 'Resultados de laboratorio')}
        subtitle={tr(
          'Photograph a lab report to see each result explained in plain words, compared only with the range printed on it. This is never a diagnosis.',
          'Fotografíe un reporte de laboratorio para ver cada resultado explicado en palabras simples, comparado solo con el rango impreso. Nunca es un diagnóstico.',
        )}
      />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <div className="space-y-6">
        <LabScan onSaved={load} />
        <section className="card">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-bold">{tr('Saved results', 'Resultados guardados')}</h2>
            {labs && labs.length > 0 && <LabsSummary labs={labs} />}
          </div>
          <div className="mt-3">
            {labs === null ? <Spinner /> : labs.length === 0 ? <Empty>{tr('No lab results yet.', 'Aún no hay resultados.')}</Empty> : (
              <LabTable labs={[...labs].sort((a, b) => Number(a.flag === 'normal') - Number(b.flag === 'normal'))} onDelete={remove} />
            )}
          </div>
        </section>
      </div>
    </>
  )
}

/** "3 of 5 results outside range" / "All results in range", counted across the saved list. */
function LabsSummary({ labs }: { labs: Lab[] }) {
  const { tr } = useLang()
  const outOfRange = labs.filter((l) => l.flag !== 'normal' && l.flag !== 'unknown').length
  return (
    <p className="text-sm font-semibold text-slate-700">
      {outOfRange === 0
        ? tr('All results in range', 'Todos los resultados en rango')
        : tr(`${outOfRange} of ${labs.length} outside range`, `${outOfRange} de ${labs.length} fuera de rango`)}
    </p>
  )
}

function LabTable({ labs, onDelete }: { labs: Lab[]; onDelete?: (id?: number) => void }) {
  const { tr, lang } = useLang()
  return (
    <ul className="divide-y divide-slate-100">
      {labs.map((l, i) => (
        <li key={l.id ?? i} className="py-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-semibold">
              {l.test_name}{' '}
              <span className="font-mono">
                {l.value_text} {l.unit}
              </span>
              <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${FLAG_STYLE[l.flag] ?? FLAG_STYLE.unknown}`}>{code(l.flag, lang)}</span>
            </p>
            <span className="text-xs text-slate-500">
              {l.ref_text && `${tr('Range', 'Rango')}: ${l.ref_text} · `}
              {formatDate(l.taken_on, lang)}
              {onDelete && l.id && (
                <button type="button" className="ml-3 text-red-700 hover:underline" onClick={() => onDelete(l.id)}>
                  {tr('Delete', 'Eliminar')}
                </button>
              )}
            </span>
          </div>
          {(lang === 'es' ? l.explanation_es : l.explanation_en) && (
            <p className="mt-1 text-sm text-slate-600">{lang === 'es' ? l.explanation_es || l.explanation_en : l.explanation_en || l.explanation_es}</p>
          )}
        </li>
      ))}
    </ul>
  )
}

function LabScan({ onSaved }: { onSaved: () => void }) {
  const { tr, lang } = useLang()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [saved, setSaved] = useState(false)

  async function read(image: string) {
    setBusy(true)
    setError('')
    setResult(null)
    setSaved(false)
    setConfirmed(false)
    try {
      setResult(await aiCall<ScanResult>('/api/ai/labs', { image }))
    } catch (err) {
      setError(apiErrorMessage(err, lang))
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!result) return
    const date = /^\d{4}-\d{2}-\d{2}$/.test(result.taken_on) ? result.taken_on : null
    const rows = result.results
      .filter((r) => r.test_name.trim() && r.value_text.trim())
      .map((r) => ({
        taken_on: date,
        lab_name: result.lab_name.slice(0, 200),
        test_name: r.test_name.slice(0, 200),
        value_text: r.value_text.slice(0, 100),
        value_num: r.value_num,
        unit: r.unit.slice(0, 40),
        ref_low: r.ref_low,
        ref_high: r.ref_high,
        ref_text: r.ref_text.slice(0, 120),
        flag: r.flag,
        explanation_en: r.explanation_en.slice(0, 1500),
        explanation_es: r.explanation_es.slice(0, 1500),
        source: 'lab_scan',
      }))
    const { error } = await backend().from('lab_results').insert(rows)
    if (error) return setError(errorMessage(error, lang))
    setSaved(true)
    setResult(null)
    onSaved()
  }

  return (
    <section className="card">
      <h2 className="font-bold">{tr('Read a lab report photo', 'Leer foto de análisis')}</h2>
      <p className="mt-1 text-sm text-slate-600">{tr('The photo is read and discarded; it is not stored.', 'La foto se lee y se descarta; no se guarda.')}</p>
      <div className="mt-3"><PhotoPicker onPhoto={read} busy={busy} /></div>
      {busy && <div className="mt-3"><Spinner label={tr('Reading the report…', 'Leyendo el reporte…')} /></div>}
      {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
      {saved && <div className="mt-3"><Notice tone="ok">{tr('Saved to your lab results.', 'Guardado en sus resultados.')}</Notice></div>}
      {result && (
        <div className="mt-4 space-y-4">
          <AssistNotice demo={result.demo} />
          {!result.readable ? (
            <Notice tone="warn">{tr('This photo could not be read as a lab report.', 'No se pudo leer esta foto como reporte de laboratorio.')}</Notice>
          ) : (
            <>
              {result.see_doctor_soon && (
                <Notice tone="error">
                  {tr('One or more values are far from the printed range. Contact your doctor soon to review them.', 'Uno o más valores están lejos del rango impreso. Contacte pronto a su médico para revisarlos.')}
                </Notice>
              )}
              <p className="rounded-xl bg-slate-50 p-3 text-sm">{lang === 'es' ? result.summary_es : result.summary_en}</p>
              <p className="text-xs text-slate-500">
                {result.lab_name} · {formatDate(result.taken_on, lang)}
              </p>
              <LabTable labs={result.results.map((r) => ({ ...r, taken_on: result.taken_on || null, lab_name: result.lab_name }))} />
              {result.warnings.length > 0 && <ul className="list-disc pl-5 text-sm text-amber-800">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
                {tr('I checked the values against my paper report.', 'Revisé los valores contra mi reporte en papel.')}
              </label>
              <button type="button" className="btn" disabled={!confirmed} onClick={save}>
                {tr('Save these results', 'Guardar estos resultados')}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  )
}
