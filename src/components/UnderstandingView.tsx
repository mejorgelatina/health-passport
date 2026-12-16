'use client'

import type { Lang } from '@/lib/i18n'

export type Understanding = {
  what_happened: string
  what_changed: string[]
  medication_changes: string[]
  action_items: string[]
  whats_next: string
  questions_to_ask: string[]
}

const SECTIONS: { key: keyof Understanding; en: string; es: string }[] = [
  { key: 'what_happened', en: 'What happened', es: 'Qué pasó' },
  { key: 'what_changed', en: 'What changed', es: 'Qué cambió' },
  { key: 'medication_changes', en: 'Medication changes', es: 'Cambios de medicamento' },
  { key: 'action_items', en: 'What to do', es: 'Qué hacer' },
  { key: 'whats_next', en: "What's next", es: 'Qué sigue' },
  { key: 'questions_to_ask', en: 'Questions to ask', es: 'Preguntas para aclarar' },
]

export function UnderstandingView({ understanding, lang }: { understanding: Understanding; lang: Lang }) {
  return (
    <dl className="space-y-3 text-sm">
      {SECTIONS.map(({ key, en, es }) => {
        const value = understanding[key]
        if (!value || (Array.isArray(value) && value.length === 0)) return null
        return (
          <div key={key}>
            <dt className="label">{lang === 'es' ? es : en}</dt>
            <dd>
              {Array.isArray(value) ? (
                <ul className="list-disc space-y-0.5 pl-5">{value.map((v) => <li key={v}>{v}</li>)}</ul>
              ) : (
                value
              )}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}
