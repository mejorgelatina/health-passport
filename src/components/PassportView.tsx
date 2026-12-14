'use client'

import type { ReactNode } from 'react'
import { ConsultSummaryView } from './ConsultSummaryView'
import { code, pick, SECTION_LABEL, type PassportSections, type SectionKey } from '@/lib/passport'
import { formatDate, type Lang } from '@/lib/i18n'

const T = (lang: Lang, en: string, es: string) => (lang === 'es' ? es : en)

function Section({ title, children, tone }: { title: string; children: ReactNode; tone?: 'alert' }) {
  return (
    <section className={`card ${tone === 'alert' ? 'border-red-200' : ''}`}>
      <h2 className={`mb-3 text-sm font-bold uppercase tracking-wide ${tone === 'alert' ? 'text-red-700' : 'text-brand-700'}`}>{title}</h2>
      {children}
    </section>
  )
}

const None = ({ lang }: { lang: Lang }) => <p className="text-sm text-slate-500">{T(lang, 'None recorded.', 'Ninguno registrado.')}</p>

/** Renders a passport's sections in the reader's language. Only sections present are shown. */
export function PassportView({ sections, lang, order }: { sections: PassportSections; lang: Lang; order?: SectionKey[] }) {
  const keys = (order ?? (['basics', 'allergies', 'medications', 'conditions', 'surgeries', 'emergency_contacts', 'labs', 'consult'] as SectionKey[])).filter((k) => sections[k] !== undefined)
  return (
    <div className="space-y-4">
      {keys.map((key) => {
        const title = SECTION_LABEL[key][lang]
        switch (key) {
          case 'basics': {
            const b = sections.basics!
            const rows: [string, string][] = [
              [T(lang, 'Blood type', 'Tipo de sangre'), b.blood_type && b.blood_type !== 'unknown' ? b.blood_type : code('unknown', lang)],
              [T(lang, 'Date of birth', 'Fecha de nacimiento'), formatDate(b.date_of_birth, lang)],
              [T(lang, 'Sex', 'Sexo'), code(b.sex, lang)],
              [T(lang, 'Height', 'Estatura'), b.height_cm ? `${b.height_cm} cm` : ''],
              [T(lang, 'Weight', 'Peso'), b.weight_kg ? `${b.weight_kg} kg` : ''],
              [T(lang, 'Country', 'País'), b.country],
              [T(lang, 'Speaks', 'Habla'), b.preferred_language === 'es' ? T(lang, 'Spanish', 'Español') : T(lang, 'English', 'Inglés')],
            ]
            return (
              <Section key={key} title={title}>
                <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                  {rows.filter(([, v]) => v).map(([label, value]) => (
                    <div key={label}><dt className="text-slate-500">{label}</dt><dd className="font-semibold">{value}</dd></div>
                  ))}
                </dl>
                {pick(b.notes, lang) && <p className="mt-3 text-sm">{pick(b.notes, lang)}</p>}
              </Section>
            )
          }
          case 'allergies': {
            const list = sections.allergies!
            return (
              <Section key={key} title={title} tone={list.length ? 'alert' : undefined}>
                {list.length === 0 ? <None lang={lang} /> : (
                  <ul className="space-y-2 text-sm">
                    {list.map((a, i) => (
                      <li key={i}>
                        <span className="font-semibold">{pick(a.substance, lang)}</span>
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${a.severity === 'severe' || a.severity === 'life_threatening' ? 'bg-red-100 text-red-800' : 'bg-slate-100 text-slate-700'}`}>{code(a.severity, lang)}</span>
                        {pick(a.reaction, lang) && <span className="text-slate-600"> — {pick(a.reaction, lang)}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )
          }
          case 'medications': {
            const list = sections.medications!
            return (
              <Section key={key} title={title}>
                {list.length === 0 ? <None lang={lang} /> : (
                  <ul className="space-y-2 text-sm">
                    {list.map((m, i) => (
                      <li key={i}>
                        <span className="font-semibold">{m.name}</span> {(typeof m.dose === 'string' ? m.dose : pick(m.dose, lang)) && <span>· {typeof m.dose === 'string' ? m.dose : pick(m.dose, lang)}</span>}
                        <span className="text-slate-600"> · {[pick(m.frequency, lang), m.times.join(', '), code(m.route, lang), pick(m.instructions, lang)].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )
          }
          case 'conditions': {
            const list = sections.conditions!
            return (
              <Section key={key} title={title}>
                {list.length === 0 ? <None lang={lang} /> : (
                  <ul className="space-y-2 text-sm">
                    {list.map((c, i) => (
                      <li key={i}>
                        <span className="font-semibold">{pick(c.name, lang)}</span>
                        <span className="text-slate-600"> · {[c.since && `${T(lang, 'since', 'desde')} ${c.since}`, code(c.status, lang), pick(c.notes, lang)].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )
          }
          case 'surgeries': {
            const list = sections.surgeries!
            return (
              <Section key={key} title={title}>
                {list.length === 0 ? <None lang={lang} /> : (
                  <ul className="space-y-2 text-sm">
                    {list.map((s, i) => (
                      <li key={i}>
                        <span className="font-semibold">{pick(s.procedure, lang)}</span>
                        <span className="text-slate-600"> · {[formatDate(s.performed_on, lang), s.facility, pick(s.notes, lang)].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )
          }
          case 'emergency_contacts': {
            const list = sections.emergency_contacts!
            return (
              <Section key={key} title={title}>
                {list.length === 0 ? <None lang={lang} /> : (
                  <ul className="space-y-2 text-sm">
                    {list.map((c, i) => (
                      <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-semibold">{c.name}</span>
                        {pick(c.relationship, lang) && <span className="text-slate-600">{pick(c.relationship, lang)}</span>}
                        {c.phone && <a className="font-medium text-brand-700 underline" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}>{c.phone}</a>}
                        <span className="chip">{c.language === 'es' ? T(lang, 'Speaks Spanish', 'Habla español') : T(lang, 'Speaks English', 'Habla inglés')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )
          }
          case 'labs': {
            const list = sections.labs!
            return (
              <Section key={key} title={title}>
                {list.length === 0 ? <None lang={lang} /> : (
                  <ul className="space-y-2 text-sm">
                    {list.map((l, i) => (
                      <li key={i}>
                        <span className="font-semibold">{l.test_name}</span> <span className="font-mono">{l.value_text} {l.unit}</span>
                        <span className="text-slate-600"> · {[l.ref_text && `${T(lang, 'range', 'rango')} ${l.ref_text}`, code(l.flag, lang), formatDate(l.taken_on, lang)].filter(Boolean).join(' · ')}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </Section>
            )
          }
          case 'consult': {
            const c = sections.consult
            return (
              <Section key={key} title={title}>
                {!c ? <None lang={lang} /> : (
                  <>
                    <p className="mb-3 text-sm text-slate-500">{c.title} · {formatDate(c.visit_date, lang)}</p>
                    <ConsultSummaryView summary={c.summary[lang]} lang={lang} />
                  </>
                )}
              </Section>
            )
          }
        }
      })}
    </div>
  )
}
