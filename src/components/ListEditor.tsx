'use client'

import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { backend, errorMessage } from '@/lib/backend'
import { code } from '@/lib/passport'
import { useLang } from '@/lib/i18n'
import { Empty, Notice } from './ui'

export type FieldDef = {
  key: string
  en: string
  es: string
  type?: 'text' | 'date' | 'select' | 'email' | 'tel'
  options?: string[]
  required?: boolean
  max?: number
  placeholder?: [string, string]
}

/** Add / list / delete rows of one owner-only table. Row level security keeps it to the user's rows. */
export function ListEditor({ table, fields, id, title, emptyText }: { table: string; fields: FieldDef[]; id?: string; title: string; emptyText: string }) {
  const { tr, lang } = useLang()
  const [rows, setRows] = useState<Record<string, unknown>[] | null>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await backend().from(table).select(['id', ...fields.map((f) => f.key)].join(', ')).order('id')
    if (error) setError(errorMessage(error, lang))
    else setRows((data ?? []) as unknown as Record<string, unknown>[])
  }, [table, fields, lang])

  useEffect(() => {
    load()
  }, [load])

  async function add(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const row = Object.fromEntries(fields.map((f) => [f.key, (draft[f.key] ?? f.options?.[0] ?? '').trim() || (f.type === 'date' ? null : '')]))
    const { error } = await backend().from(table).insert(row)
    setBusy(false)
    if (error) return setError(errorMessage(error, lang))
    setDraft({})
    load()
  }

  async function remove(rowId: unknown) {
    const { error } = await backend().from(table).delete().eq('id', rowId)
    if (error) return setError(errorMessage(error, lang))
    setRows((list) => list?.filter((r) => r.id !== rowId) ?? null)
  }

  const display = (field: FieldDef, value: unknown) => (field.type === 'select' ? code(String(value ?? ''), lang) : String(value ?? ''))

  return (
    <section id={id} className="card scroll-mt-28">
      <h2 className="font-bold">{title}</h2>
      <div className="mt-3">
        {rows === null ? null : rows.length === 0 ? (
          <Empty>{emptyText}</Empty>
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((row) => (
              <li key={String(row.id)} className="flex items-start justify-between gap-3 py-2.5">
                <div className="min-w-0 text-sm">
                  <p className="font-semibold">{display(fields[0], row[fields[0].key])}</p>
                  <p className="text-slate-600">
                    {fields
                      .slice(1)
                      .map((f) => display(f, row[f.key]))
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
                <button type="button" className="btn-danger shrink-0" onClick={() => remove(row.id)} aria-label={`${tr('Delete', 'Eliminar')} ${display(fields[0], row[fields[0].key])}`}>
                  {tr('Delete', 'Eliminar')}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <form onSubmit={add} className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {fields.map((field) => (
          <label key={field.key} className="block">
            <span className="label">{tr(field.en, field.es)}</span>
            {field.type === 'select' ? (
              <select className="input" value={draft[field.key] ?? field.options?.[0]} onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}>
                {field.options?.map((o) => (
                  <option key={o} value={o}>
                    {code(o, lang)}
                  </option>
                ))}
              </select>
            ) : (
              <input
                className="input"
                type={field.type ?? 'text'}
                required={field.required}
                maxLength={field.max ?? 200}
                placeholder={field.placeholder ? tr(...field.placeholder) : undefined}
                value={draft[field.key] ?? ''}
                onChange={(e) => setDraft({ ...draft, [field.key]: e.target.value })}
              />
            )}
          </label>
        ))}
        <div className="flex items-end">
          <button className="btn w-full" disabled={busy}>
            {tr('Add', 'Agregar')}
          </button>
        </div>
      </form>
      {error && <div className="mt-3"><Notice tone="error">{error}</Notice></div>}
    </section>
  )
}
