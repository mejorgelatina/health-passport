'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ConsultSummaryView } from '@/components/ConsultSummaryView'
import { Empty, Field, Notice, PageTitle, Spinner } from '@/components/ui'
import { aiCall, apiErrorMessage } from '@/lib/api'
import { backend, errorMessage } from '@/lib/backend'
import type { ConsultSummary } from '@/lib/passport'
import { formatDate, useLang } from '@/lib/i18n'

type Result = { demo?: boolean; en: ConsultSummary; es: ConsultSummary; urgent: boolean; urgent_message_en: string; urgent_message_es: string }
type Note = { id: number; title: string; visit_date: string | null; structured: { en?: ConsultSummary; es?: ConsultSummary }; created_at: string }

const QUESTIONS: { key: string; en: string; es: string }[] = [
  { key: 'main_concern', en: 'What is the main reason for your visit?', es: '¿Cuál es el motivo principal de su consulta?' },
  { key: 'since', en: 'Since when? Has it changed?', es: '¿Desde cuándo? ¿Ha cambiado?' },
  { key: 'helps', en: 'What makes it better?', es: '¿Qué lo mejora?' },
  { key: 'worsens', en: 'What makes it worse?', es: '¿Qué lo empeora?' },
  { key: 'medications', en: 'What have you taken for it?', es: '¿Qué ha tomado para esto?' },
  { key: 'questions', en: 'Questions for your doctor (one per line)', es: 'Preguntas para su médico (una por línea)' },
]

export default function ConsultPage() {
  const { tr, lang } = useLang()
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState('')
  const [title, setTitle] = useState('')
  const [visitDate, setVisitDate] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [view, setView] = useState<'en' | 'es'>(lang)
  const [history, setHistory] = useState<Note[] | null>(null)

  const load = useCallback(async () => {
    const { data } = await backend().from('consult_notes').select('id, title, visit_date, structured, created_at').order('created_at', { ascending: false }).limit(10)
    setHistory((data ?? []) as Note[])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function organize(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const output = await aiCall<Result>('/api/ai/consult', { notes, answers, language: lang })
      setResult(output)
      setView(lang)
    } catch (err) {
      setError(apiErrorMessage(err, lang))
    } finally {
      setBusy(false)
    }
  }

  async function save() {
    if (!result) return
    const { error } = await backend()
      .from('consult_notes')
      .insert({
        title: title.trim() || tr('Visit', 'Consulta'),
        visit_date: visitDate || null,
        raw_notes: [notes, ...QUESTIONS.map((q) => (answers[q.key] ? `${q[lang]} ${answers[q.key]}` : ''))].filter(Boolean).join('\n').slice(0, 6000),
        structured: { en: result.en, es: result.es },
        language: lang,
      })
    if (error) return setError(errorMessage(error, lang))
    setResult(null)
    setAnswers({})
    setNotes('')
    load()
  }

  async function remove(id: number) {
    await backend().from('consult_notes').delete().eq('id', id)
    load()
  }

  return (
    <>
      <PageTitle
        title={tr('Prepare my visit', 'Preparar mi consulta')}
        subtitle={tr(
          'Write how you feel in your own words. You get an ordered summary to show your doctor, in English and Spanish. It organizes what you wrote; it does not interpret it.',
          'Escriba cómo se siente con sus palabras. Obtendrá un resumen ordenado para mostrar a su médico, en inglés y español. Ordena lo que escribió; no lo interpreta.',
        )}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={organize} className="card space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={tr('Visit name', 'Nombre de la consulta')}><input className="input" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <Field label={tr('Visit date', 'Fecha de la consulta')}><input className="input" type="date" value={visitDate} onChange={(e) => setVisitDate(e.target.value)} /></Field>
          </div>
          {QUESTIONS.map((q) => (
            <Field key={q.key} label={tr(q.en, q.es)}>
              <textarea className="input min-h-[2.75rem]" rows={q.key === 'questions' ? 3 : 1} maxLength={1000} value={answers[q.key] ?? ''} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })} />
            </Field>
          ))}
          <Field label={tr('Anything else, in your words', 'Algo más, con sus palabras')}>
            <textarea className="input" rows={4} maxLength={6000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <button className="btn" disabled={busy || (!notes.trim() && !Object.values(answers).some((a) => a.trim()))}>
            {busy ? tr('Organizing…', 'Ordenando…') : tr('Organize my notes', 'Ordenar mis notas')}
          </button>
          {error && <Notice tone="error">{error}</Notice>}
          <p className="text-xs text-slate-500">
            {tr('If you have chest pain, trouble breathing or another emergency, call your local emergency number now.', 'Si tiene dolor de pecho, dificultad para respirar u otra emergencia, llame ahora al número de emergencias local.')}
          </p>
        </form>

        <div className="space-y-6">
          {busy && <Spinner label={tr('Organizing…', 'Ordenando…')} />}
          {result && (
            <section className="card space-y-4">
              {result.urgent && <Notice tone="error">{lang === 'es' ? result.urgent_message_es : result.urgent_message_en}</Notice>}
              {result.demo && (
                <Notice tone="warn">
                  {tr('Demo mode: your notes were arranged without the assistant and are not translated.', 'Modo demo: sus notas se ordenaron sin el asistente y no se tradujeron.')}
                </Notice>
              )}
              <div className="flex items-center justify-between">
                <h2 className="font-bold">{tr('Summary for my doctor', 'Resumen para mi médico')}</h2>
                <div className="inline-flex rounded-xl border border-slate-300 p-0.5 text-xs font-bold">
                  {(['en', 'es'] as const).map((l) => (
                    <button key={l} type="button" aria-pressed={view === l} onClick={() => setView(l)} className={`rounded-lg px-2.5 py-1 ${view === l ? 'bg-brand-600 text-white' : 'text-slate-600'}`}>
                      {l.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <ConsultSummaryView summary={result[view]} lang={view} />
              <p className="text-xs text-slate-500">{tr('Read it over and fix anything before you save it.', 'Revíselo y corrija lo necesario antes de guardarlo.')}</p>
              <div className="flex gap-2">
                <button type="button" className="btn" onClick={save}>{tr('Save to my record', 'Guardar en mi expediente')}</button>
                <button type="button" className="btn-ghost" onClick={() => window.print()}>{tr('Print', 'Imprimir')}</button>
              </div>
            </section>
          )}
          <section className="card">
            <h2 className="font-bold">{tr('Saved visits', 'Consultas guardadas')}</h2>
            <p className="mt-1 text-xs text-slate-500">{tr('The most recent one is included in your passport.', 'La más reciente se incluye en su pasaporte.')}</p>
            <div className="mt-3">
              {history === null ? <Spinner /> : history.length === 0 ? <Empty>{tr('No saved visits.', 'Sin consultas guardadas.')}</Empty> : (
                <ul className="space-y-3">
                  {history.map((note) => (
                    <li key={note.id}>
                      <details className="rounded-xl border border-slate-200 p-3">
                        <summary className="cursor-pointer text-sm font-semibold">
                          {note.title} <span className="font-normal text-slate-500">· {formatDate(note.visit_date ?? note.created_at, lang)}</span>
                        </summary>
                        <div className="mt-3">
                          {note.structured[lang] && <ConsultSummaryView summary={note.structured[lang]!} lang={lang} />}
                          <button type="button" className="btn-danger mt-3" onClick={() => remove(note.id)}>{tr('Delete', 'Eliminar')}</button>
                        </div>
                      </details>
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
