'use client'

import { useEffect, useState } from 'react'
import { PassportView } from '@/components/PassportView'
import { ShareLinks } from '@/components/ShareLinks'
import { Notice, PageTitle, Spinner } from '@/components/ui'
import { aiCall, apiErrorMessage } from '@/lib/api'
import { backend, errorMessage } from '@/lib/backend'
import { formatDateTime, useLang, type Lang } from '@/lib/i18n'
import { buildContent, latestPassport, loadRecord, translatableTexts, type HealthRecord, type PassportContent } from '@/lib/passport'

type Step = 'idle' | 'translating' | 'review'

export default function PassportPage() {
  const { tr, lang } = useLang()
  const [record, setRecord] = useState<HealthRecord | null>(null)
  const [published, setPublished] = useState<{ content: PassportContent; created_at: string } | null | undefined>(undefined)
  const [source, setSource] = useState<Lang>('en')
  const [texts, setTexts] = useState<Record<string, string>>({})
  const [translations, setTranslations] = useState<Record<string, string>>({})
  const [missing, setMissing] = useState<string[]>([])
  const [demo, setDemo] = useState(false)
  const [step, setStep] = useState<Step>('idle')
  const [reviewed, setReviewed] = useState(false)
  const [previewLang, setPreviewLang] = useState<Lang>('es')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [tab, setTab] = useState<'publish' | 'share'>('publish')

  useEffect(() => {
    loadRecord()
      .then((r) => {
        setRecord(r)
        setSource(r.profile?.preferred_language ?? 'en')
      })
      .catch((e) => setError(errorMessage(e, lang)))
    latestPassport().then(setPublished, () => setPublished(null))
  }, [lang])

  const target: Lang = source === 'en' ? 'es' : 'en'

  async function prepare() {
    if (!record) return
    setError('')
    setNotice('')
    setReviewed(false)
    setStep('translating')
    const all = translatableTexts(record)
    setTexts(all)
    const entries = Object.entries(all)
    const out: Record<string, string> = {}
    const miss: string[] = []
    let isDemo = false
    try {
      for (let i = 0; i < entries.length; i += 60) {
        const chunk = Object.fromEntries(entries.slice(i, i + 60))
        const result = await aiCall<{ translations: Record<string, string>; missing?: string[]; demo?: boolean }>('/api/ai/translate', { from: source, to: target, texts: chunk })
        Object.assign(out, result.translations)
        miss.push(...(result.missing ?? []))
        isDemo ||= Boolean(result.demo)
      }
      setTranslations(out)
      setMissing(miss)
      setDemo(isDemo)
      setPreviewLang(target)
      setStep('review')
    } catch (err) {
      setError(apiErrorMessage(err, lang))
      // Still let the patient translate by hand.
      setTranslations(Object.fromEntries(entries.map(([k, v]) => [k, v])))
      setMissing(entries.map(([k]) => k))
      setStep('review')
    }
  }

  async function publish() {
    if (!record) return
    setError('')
    const content = buildContent(record, source, translations)
    const { error } = await backend().from('passports').insert({ content })
    if (error) return setError(errorMessage(error, lang))
    setPublished({ content, created_at: new Date().toISOString() })
    setStep('idle')
    setNotice(tr('Published. Your share links and emergency QR now show this version.', 'Publicado. Sus enlaces y su QR de emergencia ya muestran esta versión.'))
    latestPassport().then(setPublished)
  }

  const preview = record && step === 'review' ? buildContent(record, source, translations) : published?.content

  return (
    <>
      <PageTitle
        title={tr('Health passport', 'Pasaporte de salud')}
        subtitle={tr(
          'A bilingual snapshot of your record. Publish it after reviewing the translation, then share it by QR with the sections you choose.',
          'Una foto bilingüe de su expediente. Publíquela después de revisar la traducción y compártala por QR con las secciones que elija.',
        )}
      />
      <div role="tablist" className="mb-6 inline-flex rounded-xl border border-slate-300 bg-white p-1 text-sm font-semibold">
        {(['publish', 'share'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} type="button" onClick={() => setTab(t)} className={`rounded-lg px-4 py-1.5 ${tab === t ? 'bg-brand-600 text-white' : 'text-slate-600'}`}>
            {t === 'publish' ? tr('Publish', 'Publicar') : tr('Share by QR', 'Compartir por QR')}
          </button>
        ))}
      </div>

      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      {notice && <div className="mb-4"><Notice tone="ok">{notice}</Notice></div>}

      {tab === 'share' ? (
        <ShareLinks kind="passport" hasPassport={Boolean(published)} />
      ) : !record || published === undefined ? (
        <Spinner label={tr('Loading…', 'Cargando…')} />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
          <section className="card h-fit space-y-4">
            <h2 className="font-bold">{tr('1 · Translate', '1 · Traducir')}</h2>
            <p className="text-sm text-slate-600">
              {published
                ? `${tr('Last published', 'Último publicado')}: ${formatDateTime(published.created_at, lang)}.`
                : tr('Not published yet.', 'Aún no publicado.')}
            </p>
            <label className="block text-sm">
              <span className="label">{tr('My record is written in', 'Mi expediente está escrito en')}</span>
              <select className="input" value={source} onChange={(e) => setSource(e.target.value as Lang)} disabled={step === 'translating'}>
                <option value="en">English → Español</option>
                <option value="es">Español → English</option>
              </select>
            </label>
            <button type="button" className="btn" onClick={prepare} disabled={step === 'translating'}>
              {step === 'translating' ? tr('Translating…', 'Traduciendo…') : tr('Prepare translation', 'Preparar traducción')}
            </button>

            {step === 'review' && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <h2 className="font-bold">{tr('2 · Review', '2 · Revisar')}</h2>
                {demo && missing.length > 0 && (
                  <Notice tone="warn">
                    {tr(
                      'Demo mode: only the demo patient’s sentences are translated automatically. Translate the highlighted fields yourself.',
                      'Modo demo: solo se traducen solas las frases de la paciente demo. Traduzca usted los campos resaltados.',
                    )}
                  </Notice>
                )}
                {Object.keys(texts).length === 0 ? (
                  <p className="text-sm text-slate-500">{tr('Nothing to translate.', 'Nada que traducir.')}</p>
                ) : (
                  <ul className="max-h-[28rem] space-y-2 overflow-y-auto pr-1">
                    {Object.entries(texts).map(([key, original]) => (
                      <li key={key} className="grid gap-1 text-sm">
                        <span className="text-slate-500">{original}</span>
                        <input
                          className={`input ${missing.includes(key) ? 'border-amber-400 bg-amber-50' : ''}`}
                          lang={target}
                          aria-label={`${tr('Translation of', 'Traducción de')} ${original}`}
                          value={translations[key] ?? ''}
                          maxLength={2000}
                          onChange={(e) => {
                            setTranslations({ ...translations, [key]: e.target.value })
                            setMissing((m) => m.filter((k) => k !== key))
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                )}
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={reviewed} onChange={(e) => setReviewed(e.target.checked)} />
                  {tr('I reviewed the translation and the preview.', 'Revisé la traducción y la vista previa.')}
                </label>
                <h2 className="font-bold">{tr('3 · Publish', '3 · Publicar')}</h2>
                <button type="button" className="btn" onClick={publish} disabled={!reviewed}>
                  {tr('Publish passport', 'Publicar pasaporte')}
                </button>
              </div>
            )}
          </section>

          <section>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">{step === 'review' ? tr('Preview', 'Vista previa') : tr('Published passport', 'Pasaporte publicado')}</h2>
              <div className="inline-flex rounded-xl border border-slate-300 bg-white p-0.5 text-xs font-bold">
                {(['en', 'es'] as const).map((l) => (
                  <button key={l} type="button" aria-pressed={previewLang === l} onClick={() => setPreviewLang(l)} className={`rounded-lg px-2.5 py-1 ${previewLang === l ? 'bg-brand-600 text-white' : 'text-slate-600'}`}>
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
            {preview ? (
              <>
                <p className="mb-3 text-lg font-bold">{preview.patient.name || tr('(no name)', '(sin nombre)')}</p>
                <PassportView sections={preview.sections} lang={previewLang} />
              </>
            ) : (
              <p className="text-sm text-slate-500">{tr('Prepare the translation to see a preview.', 'Prepare la traducción para ver la vista previa.')}</p>
            )}
          </section>
        </div>
      )}
    </>
  )
}
