'use client'

import type { ConsultSummary } from '@/lib/passport'
import type { Lang } from '@/lib/i18n'

const LABELS: Record<keyof ConsultSummary, [string, string]> = {
  main_concern: ['Main concern', 'Motivo principal'],
  timeline: ['Since when / how it changed', 'Desde cuándo / cómo ha cambiado'],
  symptoms: ['What I notice', 'Lo que noto'],
  what_helps: ['What helps', 'Qué ayuda'],
  what_worsens: ['What makes it worse', 'Qué lo empeora'],
  medications_mentioned: ['Medications I mentioned', 'Medicamentos que mencioné'],
  questions_for_doctor: ['My questions', 'Mis preguntas'],
}

export function ConsultSummaryView({ summary, lang }: { summary: ConsultSummary; lang: Lang }) {
  return (
    <dl className="space-y-3 text-sm">
      {(Object.keys(LABELS) as (keyof ConsultSummary)[]).map((key) => {
        const value = summary[key]
        if (!value || (Array.isArray(value) && value.length === 0)) return null
        return (
          <div key={key}>
            <dt className="label">{LABELS[key][lang === 'es' ? 1 : 0]}</dt>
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
