'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Empty, Notice, PageTitle } from '@/components/ui'
import { backend, errorMessage } from '@/lib/backend'
import { useLang } from '@/lib/i18n'

type Meal = { id: number; day: string; slot: string; name: string; notes: string }
type Item = { id: number; name: string; quantity: string; done: boolean }

const SLOTS: { key: string; en: string; es: string }[] = [
  { key: 'breakfast', en: 'Breakfast', es: 'Desayuno' },
  { key: 'lunch', en: 'Lunch', es: 'Comida' },
  { key: 'dinner', en: 'Dinner', es: 'Cena' },
  { key: 'snack', en: 'Snack', es: 'Colación' },
]

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

function weekOf(offset: number): string[] {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) + offset * 7)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    return iso(d)
  })
}

export default function DietPage() {
  const { tr, lang } = useLang()
  const [offset, setOffset] = useState(0)
  const days = useMemo(() => weekOf(offset), [offset])
  const [meals, setMeals] = useState<Meal[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [error, setError] = useState('')
  const [mealDraft, setMealDraft] = useState({ day: iso(new Date()), slot: 'lunch', name: '', notes: '' })
  const [itemDraft, setItemDraft] = useState({ name: '', quantity: '' })

  const load = useCallback(async () => {
    const db = backend()
    const [m, g] = await Promise.all([
      db.from('meals').select('id, day, slot, name, notes').gte('day', days[0]).lte('day', days[6]).order('day').order('id'),
      db.from('grocery_items').select('id, name, quantity, done').order('done').order('id'),
    ])
    const failed = m.error ?? g.error
    if (failed) return setError(errorMessage(failed, lang))
    setMeals((m.data ?? []) as Meal[])
    setItems((g.data ?? []) as Item[])
  }, [days, lang])

  useEffect(() => {
    load()
  }, [load])

  async function run(promise: PromiseLike<{ error: unknown }>) {
    const { error } = await promise
    if (error) setError(errorMessage(error as { code?: string }, lang))
    else load()
  }

  function addMeal(event: FormEvent) {
    event.preventDefault()
    run(backend().from('meals').insert({ ...mealDraft, name: mealDraft.name.trim() }))
    setMealDraft({ ...mealDraft, name: '', notes: '' })
  }
  function addItem(event: FormEvent) {
    event.preventDefault()
    run(backend().from('grocery_items').insert({ name: itemDraft.name.trim(), quantity: itemDraft.quantity.trim() }))
    setItemDraft({ name: '', quantity: '' })
  }

  const slotLabel = (key: string) => {
    const slot = SLOTS.find((s) => s.key === key)
    return slot ? tr(slot.en, slot.es) : key
  }
  const dayLabel =(day: string) => new Date(`${day}T00:00:00`).toLocaleDateString(lang === 'es' ? 'es-MX' : 'en-US', { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <>
      <PageTitle
        title={tr('Diet planner', 'Plan de dieta')}
        subtitle={tr(
          'Plan meals for your diet or recovery and keep the grocery list next to them. Follow the diet your care team gave you.',
          'Planee comidas para su dieta o recuperación y tenga la lista del súper al lado. Siga la dieta que le indicó su equipo médico.',
        )}
      />
      {error && <div className="mb-4"><Notice tone="error">{error}</Notice></div>}
      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="font-bold">{tr('Week', 'Semana')}</h2>
            <div className="flex gap-1">
              <button type="button" className="btn-ghost px-3 py-1" onClick={() => setOffset(offset - 1)} aria-label={tr('Previous week', 'Semana anterior')}>←</button>
              <button type="button" className="btn-ghost px-3 py-1" onClick={() => setOffset(0)}>{tr('This week', 'Esta semana')}</button>
              <button type="button" className="btn-ghost px-3 py-1" onClick={() => setOffset(offset + 1)} aria-label={tr('Next week', 'Semana siguiente')}>→</button>
            </div>
          </div>
          <ul className="space-y-3">
            {days.map((day) => {
              const list = meals.filter((m) => m.day === day)
              return (
                <li key={day} className="rounded-xl border border-slate-200 p-3">
                  <p className={`text-sm font-semibold ${day === iso(new Date()) ? 'text-brand-700' : ''}`}>{dayLabel(day)}</p>
                  {list.length === 0 ? (
                    <p className="text-xs text-slate-400">{tr('Nothing planned', 'Nada planeado')}</p>
                  ) : (
                    <ul className="mt-1 space-y-1">
                      {list.map((m) => (
                        <li key={m.id} className="flex items-start justify-between gap-2 text-sm">
                          <span>
                            <span className="chip mr-2">{slotLabel(m.slot)}</span>
                            {m.name}
                            {m.notes && <span className="text-slate-500"> · {m.notes}</span>}
                          </span>
                          <button type="button" className="text-xs text-red-700 hover:underline" onClick={() => run(backend().from('meals').delete().eq('id', m.id))}>
                            {tr('Remove', 'Quitar')}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              )
            })}
          </ul>
          <form onSubmit={addMeal} className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-4">
            <select className="input" value={mealDraft.day} onChange={(e) => setMealDraft({ ...mealDraft, day: e.target.value })} aria-label={tr('Day', 'Día')}>
              {days.map((d) => <option key={d} value={d}>{dayLabel(d)}</option>)}
            </select>
            <select className="input" value={mealDraft.slot} onChange={(e) => setMealDraft({ ...mealDraft, slot: e.target.value })} aria-label={tr('Meal', 'Comida')}>
              {SLOTS.map((s) => <option key={s.key} value={s.key}>{tr(s.en, s.es)}</option>)}
            </select>
            <input className="input" required maxLength={200} placeholder={tr('e.g. Chicken broth', 'p. ej. Caldo de pollo')} value={mealDraft.name} onChange={(e) => setMealDraft({ ...mealDraft, name: e.target.value })} aria-label={tr('Dish', 'Platillo')} />
            <button className="btn">{tr('Add meal', 'Agregar comida')}</button>
          </form>
        </section>

        <section className="card h-fit">
          <h2 className="font-bold">{tr('Grocery list', 'Lista del súper')}</h2>
          <form onSubmit={addItem} className="mt-3 flex gap-2">
            <input className="input" required maxLength={200} placeholder={tr('Item', 'Artículo')} value={itemDraft.name} onChange={(e) => setItemDraft({ ...itemDraft, name: e.target.value })} aria-label={tr('Item', 'Artículo')} />
            <input className="input w-24" maxLength={40} placeholder={tr('Qty', 'Cant.')} value={itemDraft.quantity} onChange={(e) => setItemDraft({ ...itemDraft, quantity: e.target.value })} aria-label={tr('Quantity', 'Cantidad')} />
            <button className="btn">+</button>
          </form>
          <div className="mt-3">
            {items.length === 0 ? <Empty>{tr('Your list is empty.', 'Su lista está vacía.')}</Empty> : (
              <ul className="divide-y divide-slate-100">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
                    <input type="checkbox" checked={item.done} onChange={() => run(backend().from('grocery_items').update({ done: !item.done }).eq('id', item.id))} aria-label={item.name} />
                    <span className={`flex-1 ${item.done ? 'text-slate-400 line-through' : ''}`}>{item.name} {item.quantity && <span className="text-slate-500">· {item.quantity}</span>}</span>
                    <button type="button" className="text-xs text-red-700 hover:underline" onClick={() => run(backend().from('grocery_items').delete().eq('id', item.id))}>{tr('Remove', 'Quitar')}</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {items.some((i) => i.done) && (
            <button type="button" className="btn-ghost mt-3 w-full" onClick={() => run(backend().from('grocery_items').delete().eq('done', true))}>
              {tr('Clear checked items', 'Borrar los marcados')}
            </button>
          )}
        </section>
      </div>
    </>
  )
}
