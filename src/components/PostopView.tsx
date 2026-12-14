'use client'

import type { PostopContent } from '@/lib/clinic'
import { pick } from '@/lib/passport'
import type { Lang } from '@/lib/i18n'

const ROWS: { key: keyof Omit<PostopContent, 'written_in'>; en: string; es: string }[] = [
  { key: 'procedure', en: 'Procedure', es: 'Procedimiento' },
  { key: 'summary', en: 'What was done', es: 'Qué se hizo' },
  { key: 'care_instructions', en: 'Care at home', es: 'Cuidados en casa' },
  { key: 'follow_up', en: 'Follow-up', es: 'Seguimiento' },
]

export function PostopView({ content, lang }: { content: PostopContent; lang: Lang }) {
  return (
    <dl className="space-y-3 text-sm">
      {ROWS.map((row) =>
        pick(content[row.key], lang) ? (
          <div key={row.key}>
            <dt className="label">{lang === 'es' ? row.es : row.en}</dt>
            <dd className="whitespace-pre-line">{pick(content[row.key], lang)}</dd>
          </div>
        ) : null,
      )}
      {content.written_in !== lang && (
        <p className="text-xs text-slate-500">
          {lang === 'es' ? 'Escrito en inglés por el equipo y traducido; ante cualquier duda, pregunte al equipo.' : 'Written in Spanish by the care team and translated; if anything is unclear, ask the team.'}
        </p>
      )}
    </dl>
  )
}
