'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'es'

type LangContext = {
  lang: Lang
  setLang: (lang: Lang) => void
  /** Picks the string for the current language: tr('Save', 'Guardar'). */
  tr: (en: string, es: string) => string
}

const Context = createContext<LangContext | null>(null)
const STORAGE_KEY = 'hp.lang'

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en')

  useEffect(() => {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'es') setLangState(saved)
    else if (navigator.language?.toLowerCase().startsWith('es')) setLangState('es')
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setLangState(next)
    window.localStorage.setItem(STORAGE_KEY, next)
  }, [])

  const value = useMemo<LangContext>(
    () => ({ lang, setLang, tr: (en, es) => (lang === 'es' ? es : en) }),
    [lang, setLang],
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useLang(): LangContext {
  const value = useContext(Context)
  if (!value) throw new Error('useLang must be used inside <LangProvider>')
  return value
}

export function formatDate(value: string | null | undefined, lang: Lang): string {
  if (!value) return ''
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(lang === 'es' ? 'es-MX' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' })
}

export function formatDateTime(value: string | null | undefined, lang: Lang): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(lang === 'es' ? 'es-MX' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })
}

export function formatMoney(value: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === 'es' ? 'es-MX' : 'en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value)
}

export function formatCurrency(value: number, currency: 'MXN' | 'USD', lang: Lang): string {
  return new Intl.NumberFormat(lang === 'es' ? 'es-MX' : 'en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
}

// Approximate, for reference only — not a live rate. Update by hand until this
// is wired to a real FX source; never present it as a live quote.
export const APPROX_MXN_PER_USD = 18.5
