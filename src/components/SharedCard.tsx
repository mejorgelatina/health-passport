'use client'

import { useEffect, useRef, useState } from 'react'
import { PassportView } from './PassportView'
import { LangToggle, Logo, Spinner } from './ui'
import { backend } from '@/lib/backend'
import { formatDateTime, useLang } from '@/lib/i18n'
import type { PassportSections, SectionKey } from '@/lib/passport'

type Card =
  | { status: 'unavailable' }
  | { status: 'empty'; kind: string }
  | { status: 'ok'; kind: 'passport' | 'emergency'; published_at: string; patient: { name: string }; sections: PassportSections; alert: string | null }

const EMERGENCY_ORDER: SectionKey[] = ['allergies', 'medications', 'conditions', 'basics', 'emergency_contacts', 'surgeries', 'labs', 'consult']

/** What someone who scans a QR sees. Signed out; reads only what the patient chose to show. */
export function SharedCard({ token, kind }: { token: string; kind: 'passport' | 'emergency' }) {
  const { tr, lang } = useLang()
  const [card, setCard] = useState<Card | null>(null)
  const [failed, setFailed] = useState(false)
  const opened = useRef(false)

  useEffect(() => {
    if (opened.current) return
    opened.current = true
    backend()
      .rpc('open_shared_card', { p_token: token, p_language: navigator.language?.slice(0, 5) ?? '' })
      .then(({ data, error }) => {
        if (error) setFailed(true)
        else setCard(data as Card)
      })
  }, [token])

  const emergency = kind === 'emergency'

  return (
    <div className="min-h-dvh">
      <header className={`no-print ${emergency ? 'bg-red-700 text-white' : 'border-b border-slate-200 bg-white'}`}>
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          {emergency ? <span className="text-lg font-extrabold tracking-wide">⚕ {tr('EMERGENCY MEDICAL INFO', 'INFORMACIÓN MÉDICA DE EMERGENCIA')}</span> : <Logo />}
          <LangToggle className="ml-auto text-slate-900" />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6">
        {failed ? (
          <p className="card text-sm">{tr('This card could not be loaded. Check your connection and try again.', 'No se pudo cargar esta tarjeta. Revise su conexión e intente de nuevo.')}</p>
        ) : !card ? (
          <Spinner label={tr('Opening…', 'Abriendo…')} />
        ) : card.status !== 'ok' ? (
          <div className="card text-center">
            <p className="text-lg font-bold">{tr('This link is not available', 'Este enlace no está disponible')}</p>
            <p className="mt-2 text-sm text-slate-600">
              {tr('The patient may have switched it off, or it expired.', 'Es posible que el paciente lo haya apagado o que haya vencido.')}
            </p>
            {emergency && <p className="mt-4 font-semibold text-red-700">{tr('In an emergency, call your local emergency number.', 'En una emergencia, llame al número de emergencias local.')}</p>}
          </div>
        ) : (
          <>
            <div className="mb-4">
              <p className="text-sm text-slate-500">{emergency ? tr('Patient', 'Paciente') : tr('Health passport of', 'Pasaporte de salud de')}</p>
              <h1 className="text-3xl font-extrabold">{card.patient.name || tr('(name not shared)', '(nombre no compartido)')}</h1>
              <p className="mt-1 text-xs text-slate-500">
                {tr('Published by the patient', 'Publicado por el paciente')} {formatDateTime(card.published_at, lang)} · {tr('Read it in English or Spanish with the button above.', 'Léalo en inglés o español con el botón de arriba.')}
              </p>
            </div>
            {card.alert && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900" role="status">
                {tr(
                  'The patient’s emergency contacts are being alerted that this card was opened (simulated in this demo).',
                  'Se está avisando a los contactos de emergencia del paciente que se abrió esta tarjeta (simulado en esta demo).',
                )}
              </div>
            )}
            {Object.keys(card.sections).length === 0 ? (
              <p className="card text-sm text-slate-600">{tr('The patient chose not to show any section on this link.', 'El paciente eligió no mostrar ninguna sección en este enlace.')}</p>
            ) : (
              <PassportView sections={card.sections} lang={lang} order={emergency ? EMERGENCY_ORDER : undefined} />
            )}
            <p className="mt-6 text-xs text-slate-500">
              {tr(
                'Information entered and translated by the patient, who reviewed it. Confirm critical details directly with the patient or their doctor. Demo prototype with synthetic data.',
                'Información capturada y traducida por el paciente, quien la revisó. Confirme los datos críticos con el paciente o su médico. Prototipo de demostración con datos sintéticos.',
              )}
            </p>
          </>
        )}
      </main>
    </div>
  )
}
