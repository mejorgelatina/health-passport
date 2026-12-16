'use client'

import { useCallback, useEffect, useState } from 'react'
import { PhotoPicker } from '@/components/PhotoPicker'
import { UnderstandingView, type Understanding } from '@/components/UnderstandingView'
import { AssistNotice, Empty, Notice, PageTitle, Spinner } from '@/components/ui'
import { aiCall, apiErrorMessage } from '@/lib/api'
import { backend, errorMessage } from '@/lib/backend'
import { formatDate, useLang } from '@/lib/i18n'

type DocType = 'prescription' | 'lab_order' | 'discharge' | 'referral' | 'medical_note'

const DOC_LABEL: Record<DocType, [string, string]> = {
  prescription: ['Prescription', 'Receta'],
  lab_order: ['Lab order', 'Orden de laboratorio'],
  discharge: ['Discharge summary', 'Resumen de alta'],
  referral: ['Referral', 'Referencia'],
  medical_note: ['Medical note', 'Nota médica'],
}

type Result = { demo?: boolean; readable: boolean; doc_type: DocType; title: string; date: string; en: Understanding; es: Understanding; warnings: string[] }
type Saved = { id: number; title: string; doc_type: DocType; visit_date: string | null; structured: { en?: Understanding; es?: Understanding }; created_at: string }

export default function VisitSummaryPage() {
  const { tr, lang } = useLang()
  const [history, setHistory] = useState<Saved[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [view, setView] = useState<'en' | 'es'>(lang)

  const load = useCallback(async () => {
    const { data } = await backend()
      .from('visit_understandings')
      .select('id, title, doc_type, visit_date, structured, created_at')
      .order('created_at', { ascending: false })
      .limit(10)
    setHistory((data ?? []) as Saved[])
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function read(image: string) {
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const output = await aiCall<Result>('/api/ai/understand', { image, language: lang })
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
    const date = /^\d{4}-\d{2}-\d{2}$/.test(result.date) ? result.date : null
    const { error } = await backend()
      .from('visit_understandings')
      .insert({
        title: result.title.slice(0, 200) || tr('Visit', 'Consulta'),
        doc_type: result.doc_type,
        visit_date: date,
        structured: { en: result.en, es: result.es },
        language: lang,
      })
    if (error) return setError(errorMessage(error, lang))
    setResult(null)
    load()
  }

  async function remove(id: number) {
    await backend().from('visit_understandings').delete().eq('id', id)
    load()
  }

  return (
    <>
      <PageTitle
        title={tr('Understand my visit', 'Entender mi consulta')}
        subtitle={tr(
          'Photograph a prescription, note, lab order, discharge summary or referral to see it organized in plain words: what happened, what changed, and what to do next. This is never a diagnosis.',
          'Fotografíe una receta, nota, orden de laboratorio, resumen de alta o referencia para verla organizada en palabras simples: qué pasó, qué cambió y qué hacer después. Nunca es un diagnóstico.',
        )}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-3">
          <h2 className="font-bold">{tr('Read a document photo', 'Leer foto de un documento')}</h2>
          <p className="text-sm text-slate-600">{tr('The photo is read and discarded; it is not stored.', 'La foto se lee y se descarta; no se guarda.')}</p>
          <PhotoPicker onPhoto={read} busy={busy} />
          {busy && <Spinner label={tr('Reading the document…', 'Leyendo el documento…')} />}
          {error && <Notice tone="error">{error}</Notice>}
          <p className="text-xs text-slate-500">
            {tr('If you have chest pain, trouble breathing or another emergency, call your local emergency number now.', 'Si tiene dolor de pecho, dificultad para respirar u otra emergencia, llame ahora al número de emergencias local.')}
          </p>
        </section>

        <div className="space-y-6">
          {result && (
            <section className="card space-y-4">
              <AssistNotice demo={result.demo} />
              {!result.readable ? (
                <Notice tone="warn">{tr('This photo could not be read as a medical document.', 'No se pudo leer esta foto como documento médico.')}</Notice>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold">
                      {result.title || tr(DOC_LABEL[result.doc_type][0], DOC_LABEL[result.doc_type][1])}
                    </h2>
                    <div className="inline-flex rounded-xl border border-slate-300 p-0.5 text-xs font-bold">
                      {(['en', 'es'] as const).map((l) => (
                        <button key={l} type="button" aria-pressed={view === l} onClick={() => setView(l)} className={`rounded-lg px-2.5 py-1 ${view === l ? 'bg-brand-600 text-white' : 'text-slate-600'}`}>
                          {l.toUpperCase()}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-500">
                    {tr(DOC_LABEL[result.doc_type][0], DOC_LABEL[result.doc_type][1])} {result.date && `· ${formatDate(result.date, lang)}`}
                  </p>
                  <UnderstandingView understanding={result[view]} lang={view} />
                  {result.warnings.length > 0 && <ul className="list-disc pl-5 text-sm text-amber-800">{result.warnings.map((w) => <li key={w}>{w}</li>)}</ul>}
                  <p className="text-xs text-slate-500">{tr('Read it over and confirm anything unclear with your doctor before you save it.', 'Revíselo y confirme con su médico lo que no quede claro antes de guardarlo.')}</p>
                  <div className="flex gap-2">
                    <button type="button" className="btn" onClick={save}>{tr('Save to my record', 'Guardar en mi expediente')}</button>
                    <button type="button" className="btn-ghost" onClick={() => window.print()}>{tr('Print', 'Imprimir')}</button>
                  </div>
                </>
              )}
            </section>
          )}
          <section className="card">
            <h2 className="font-bold">{tr('Saved readings', 'Lecturas guardadas')}</h2>
            <div className="mt-3">
              {history === null ? <Spinner /> : history.length === 0 ? <Empty>{tr('No saved readings yet.', 'Aún no hay lecturas guardadas.')}</Empty> : (
                <ul className="space-y-3">
                  {history.map((note) => (
                    <li key={note.id}>
                      <details className="rounded-xl border border-slate-200 p-3">
                        <summary className="cursor-pointer text-sm font-semibold">
                          {note.title} <span className="font-normal text-slate-500">· {formatDate(note.visit_date ?? note.created_at, lang)}</span>
                        </summary>
                        <div className="mt-3">
                          {note.structured[lang] && <UnderstandingView understanding={note.structured[lang]!} lang={lang} />}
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
