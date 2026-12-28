'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { ConsultSummaryView } from '@/components/ConsultSummaryView'
import { Empty, Field, Notice, PageTitle, Spinner } from '@/components/ui'
import { aiCall, apiErrorMessage } from '@/lib/api'
import { backend, errorMessage } from '@/lib/backend'
import type { ConsultSummary } from '@/lib/passport'
import { formatDate, useLang } from '@/lib/i18n'

type Severity = 'mild' | 'moderate' | 'severe'
type Log = { id: number; severity: Severity; note: string; logged_at: string }
type Result = { demo?: boolean; en: ConsultSummary; es: ConsultSummary; urgent: boolean; urgent_message_en: string; urgent_message_es: string }

const SEVERITY_LABEL: Record<Severity, [string, string]> = {
  mild: ['Mild', 'Leve'],
  moderate: ['Moderate', 'Moderado'],
  severe: ['Severe', 'Severo'],
}
const SEVERITY_COLOR: Record<Severity, string> = {
  mild: 'bg-emerald-500',
  moderate: 'bg-amber-500',
  severe: 'bg-rose-500',
}
const READY_AFTER = 3

export default function SymptomsPage() {
  const { tr, lang } = useLang()
  const [logs, setLogs] = useState<Log[] | null>(null)
  const [severity, setSeverity] = useState<Severity>('mild')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [view, setView] = useState<'en' | 'es'>(lang)
  const [reporting, setReporting] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await backend().from('symptom_logs').select('id, severity, note, logged_at').order('logged_at', { ascending: false }).order('created_at', { ascending: false }).limit(60)
    if (error) return setError(errorMessage(error, lang))
    setLogs((data ?? []) as Log[])
  }, [lang])

  useEffect(() => {
    load()
  }, [load])

  async function addLog(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await backend().from('symptom_logs').insert({ severity, note: note.trim() })
    setBusy(false)
    if (error) return setError(errorMessage(error, lang))
    setNote('')
    load()
  }

  async function remove(id: number) {
    await backend().from('symptom_logs').delete().eq('id', id)
    load()
  }

  const counts = useMemo(() => {
    const c: Record<Severity, number> = { mild: 0, moderate: 0, severe: 0 }
    for (const l of logs ?? []) c[l.severity]++
    return c
  }, [logs])
  const maxCount = Math.max(1, counts.mild, counts.moderate, counts.severe)

  async function organize() {
    if (!logs || logs.length === 0) return
    setReporting(true)
    setError('')
    setResult(null)
    const notes = [...logs]
      .reverse()
      .map((l) => `${formatDate(l.logged_at, lang)} — ${tr(...SEVERITY_LABEL[l.severity])}${l.note ? `: ${l.note}` : ''}`)
      .join('\n')
    try {
      const output = await aiCall<Result>('/api/ai/consult', { notes, answers: {}, language: lang })
      setResult(output)
      setView(lang)
    } catch (err) {
      setError(apiErrorMessage(err, lang))
    } finally {
      setReporting(false)
    }
  }

  async function saveReport() {
    if (!result) return
    const { error } = await backend()
      .from('consult_notes')
      .insert({
        title: tr('Symptom log report', 'Reporte de síntomas'),
        visit_date: new Date().toISOString().slice(0, 10),
        raw_notes: (logs ?? []).map((l) => `${l.logged_at} ${l.severity} ${l.note}`).join('\n').slice(0, 6000),
        structured: { en: result.en, es: result.es },
        language: lang,
      })
    if (error) return setError(errorMessage(error, lang))
    setResult(null)
  }

  return (
    <>
      <PageTitle
        title={tr('Symptom log', 'Mis síntomas')}
        subtitle={tr(
          'Log how you feel, day by day. Once you have a few entries, turn them into an organized report for your doctor — it organizes what you wrote, it does not interpret it.',
          'Registre cómo se siente, día a día. Con unas cuantas entradas, conviértalas en un reporte ordenado para su médico — ordena lo que escribió, no lo interpreta.',
        )}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <form onSubmit={addLog} className="card space-y-3">
            <h2 className="font-bold">{tr('How do you feel today?', '¿Cómo se siente hoy?')}</h2>
            <div className="flex gap-2">
              {(['mild', 'moderate', 'severe'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={severity === s}
                  onClick={() => setSeverity(s)}
                  className={`flex-1 rounded-xl border px-3 py-2 text-sm font-semibold ${severity === s ? `${SEVERITY_COLOR[s]} border-transparent text-white` : 'border-slate-300 text-slate-600'}`}
                >
                  {tr(...SEVERITY_LABEL[s])}
                </button>
              ))}
            </div>
            <Field label={tr('Anything else, in your words (optional)', 'Algo más, con sus palabras (opcional)')}>
              <textarea className="input" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
            <button className="btn" disabled={busy}>{busy ? tr('Saving…', 'Guardando…') : tr('Log today', 'Registrar hoy')}</button>
            {error && <Notice tone="error">{error}</Notice>}
            <p className="text-xs text-slate-500">
              {tr('If you have chest pain, trouble breathing or another emergency, call your local emergency number now.', 'Si tiene dolor de pecho, dificultad para respirar u otra emergencia, llame ahora al número de emergencias local.')}
            </p>
          </form>

          <section className="card space-y-3">
            <h2 className="font-bold">{tr('Symptom activity', 'Actividad de síntomas')}</h2>
            {logs === null ? (
              <Spinner />
            ) : logs.length === 0 ? (
              <Empty>{tr('No entries yet.', 'Aún no hay registros.')}</Empty>
            ) : (
              <div className="space-y-2">
                {(['severe', 'moderate', 'mild'] as const).map((s) => (
                  <div key={s} className="flex items-center gap-2 text-xs">
                    <span className="w-16 text-slate-600">{tr(...SEVERITY_LABEL[s])}</span>
                    <div className="h-3 flex-1 rounded-full bg-slate-100">
                      <div className={`h-3 rounded-full ${SEVERITY_COLOR[s]}`} style={{ width: `${(counts[s] / maxCount) * 100}%` }} />
                    </div>
                    <span className="w-4 text-right text-slate-500">{counts[s]}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {logs && logs.length < READY_AFTER ? (
            <Notice tone="warn">
              {tr(
                `${READY_AFTER - logs.length} more ${READY_AFTER - logs.length === 1 ? 'entry' : 'entries'} to your first doctor report.`,
                `Faltan ${READY_AFTER - logs.length} registro(s) para su primer reporte al médico.`,
              )}
            </Notice>
          ) : logs && logs.length >= READY_AFTER && !result ? (
            <section className="card space-y-2">
              <h2 className="font-bold">{tr('Ready for your doctor', 'Listo para su médico')}</h2>
              <p className="text-sm text-slate-600">{tr('Keep logging and it writes itself.', 'Siga registrando y se escribe solo.')}</p>
              <button type="button" className="btn" disabled={reporting} onClick={organize}>
                {reporting ? tr('Organizing…', 'Ordenando…') : tr('Organize my log for my doctor', 'Ordenar mi registro para mi médico')}
              </button>
            </section>
          ) : null}
        </div>

        <div className="space-y-6">
          {result && (
            <section className="card space-y-4">
              {result.urgent && <Notice tone="error">{lang === 'es' ? result.urgent_message_es : result.urgent_message_en}</Notice>}
              {result.demo && (
                <Notice tone="warn">
                  {tr('Demo mode: your log was arranged without the assistant and is not translated.', 'Modo demo: su registro se ordenó sin el asistente y no se tradujo.')}
                </Notice>
              )}
              <div className="flex items-center justify-between">
                <h2 className="font-bold">{tr('Report for my doctor', 'Reporte para mi médico')}</h2>
                <div className="inline-flex rounded-xl border border-slate-300 p-0.5 text-xs font-bold">
                  {(['en', 'es'] as const).map((l) => (
                    <button key={l} type="button" aria-pressed={view === l} onClick={() => setView(l)} className={`rounded-lg px-2.5 py-1 ${view === l ? 'bg-brand-600 text-white' : 'text-slate-600'}`}>
                      {l.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <ConsultSummaryView summary={result[view]} lang={view} />
              <div className="flex gap-2">
                <button type="button" className="btn" onClick={saveReport}>{tr('Save to my record', 'Guardar en mi expediente')}</button>
                <button type="button" className="btn-ghost" onClick={() => window.print()}>{tr('Print', 'Imprimir')}</button>
              </div>
            </section>
          )}

          <section className="card">
            <h2 className="font-bold">{tr('Your entries', 'Sus registros')}</h2>
            <div className="mt-3">
              {logs === null ? <Spinner /> : logs.length === 0 ? <Empty>{tr('No entries yet.', 'Aún no hay registros.')}</Empty> : (
                <ul className="space-y-2">
                  {logs.map((l) => (
                    <li key={l.id} className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm">
                      <span>
                        <span className="flex items-center gap-2 font-semibold">
                          <span className={`inline-block h-2 w-2 rounded-full ${SEVERITY_COLOR[l.severity]}`} />
                          {tr(...SEVERITY_LABEL[l.severity])} <span className="font-normal text-slate-500">· {formatDate(l.logged_at, lang)}</span>
                        </span>
                        {l.note && <span className="block text-slate-600">{l.note}</span>}
                      </span>
                      <button type="button" className="text-xs text-slate-400 underline" onClick={() => remove(l.id)}>{tr('Delete', 'Eliminar')}</button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>
      </div>
    </>
  )
}
