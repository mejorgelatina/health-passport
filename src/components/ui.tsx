'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { ReactNode } from 'react'
import { useAuth } from '@/lib/auth'
import { BRAND } from '@/lib/brand'
import { useLang } from '@/lib/i18n'

export function LangToggle({ className = '' }: { className?: string }) {
  const { lang, setLang, tr } = useLang()
  return (
    <div role="group" aria-label={tr('Language', 'Idioma')} className={`inline-flex rounded-xl border border-slate-300 bg-white p-0.5 text-xs font-bold ${className}`}>
      {(['en', 'es'] as const).map((value) => (
        <button
          key={value}
          type="button"
          onClick={() => setLang(value)}
          aria-pressed={lang === value}
          className={`rounded-lg px-2.5 py-1 ${lang === value ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
        >
          {value.toUpperCase()}
        </button>
      ))}
    </div>
  )
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-bold text-brand-900">
      <svg aria-hidden viewBox="0 0 32 32" className="h-7 w-7">
        <rect x="3" y="5" width="26" height="22" rx="5" className="fill-brand-600" />
        <path d="M16 10v12M10 16h12" stroke="white" strokeWidth="3.2" strokeLinecap="round" />
      </svg>
      {BRAND.name}
    </span>
  )
}

const PATIENT_NAV: { href: string; en: string; es: string }[] = [
  { href: '/app', en: 'Home', es: 'Inicio' },
  { href: '/app/profile', en: 'Profile', es: 'Perfil' },
  { href: '/app/medications', en: 'Medications', es: 'Medicamentos' },
  { href: '/app/labs', en: 'Labs', es: 'Análisis' },
  { href: '/app/consult', en: 'Visit prep', es: 'Consulta' },
  { href: '/app/symptoms', en: 'Symptom log', es: 'Mis síntomas' },
  { href: '/app/visit-summary', en: 'Understand my visit', es: 'Entender mi consulta' },
  { href: '/app/passport', en: 'Passport', es: 'Pasaporte' },
  { href: '/app/emergency', en: 'Emergency QR', es: 'QR de emergencia' },
  { href: '/app/diet', en: 'Diet', es: 'Dieta' },
  { href: '/app/trips', en: 'My trips', es: 'Mis viajes' },
  { href: '/app/recovery', en: 'Where to find it', es: 'Dónde encontrarlo' },
]

export function AppHeader({ area = 'patient' }: { area?: 'patient' | 'staff' | 'public' }) {
  const { tr } = useLang()
  const { user, isStaff, signOut } = useAuth()
  const pathname = usePathname()
  return (
    <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
        <Link href={user ? '/app' : '/'} className="shrink-0">
          <Logo />
        </Link>
        <span className="demo-badge hidden sm:inline-flex">{tr('Demo · synthetic data', 'Demo · datos sintéticos')}</span>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/clinic" className="hidden text-sm font-medium text-slate-600 hover:text-brand-700 md:inline">
            {tr('Medical group', 'Grupo médico')}
          </Link>
          {isStaff && (
            <Link href="/staff" className="text-sm font-medium text-slate-600 hover:text-brand-700">
              {tr('Staff', 'Equipo')}
            </Link>
          )}
          <LangToggle />
          {user ? (
            <button type="button" onClick={() => signOut().then(() => (window.location.href = '/'))} className="btn-ghost px-3 py-1.5">
              {tr('Sign out', 'Salir')}
            </button>
          ) : (
            <Link href="/login" className="btn px-3 py-1.5">
              {tr('Sign in', 'Entrar')}
            </Link>
          )}
        </div>
      </div>
      {area === 'patient' && user && (
        <nav aria-label={tr('Sections', 'Secciones')} className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2">
          {PATIENT_NAV.map((item) => {
            const active = item.href === '/app' ? pathname === '/app' : pathname?.startsWith(item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium ${active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                {tr(item.en, item.es)}
              </Link>
            )
          })}
        </nav>
      )}
    </header>
  )
}

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions}
    </div>
  )
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'error' | 'ok'; children: ReactNode }) {
  const styles = {
    info: 'border-brand-200 bg-brand-50 text-brand-900',
    warn: 'border-amber-300 bg-amber-50 text-amber-900',
    error: 'border-red-200 bg-red-50 text-red-800',
    ok: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  }[tone]
  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-xl border px-4 py-3 text-sm ${styles}`}>
      {children}
    </div>
  )
}

/** Shown wherever an assistant result appears: it is help, the patient confirms it. */
export function AssistNotice({ demo }: { demo?: boolean }) {
  const { tr } = useLang()
  return (
    <Notice tone="warn">
      {demo && <strong className="mr-1">{tr('Demo mode: this is a sample result; your photo was not read.', 'Modo demo: este es un resultado de ejemplo; su foto no se leyó.')}</strong>}
      {tr(
        'This is a reading aid, not a diagnosis. Check every field against the paper, fix what is wrong, and confirm with your doctor or pharmacist.',
        'Esto es una ayuda de lectura, no un diagnóstico. Revise cada dato contra el papel, corrija lo que esté mal y confírmelo con su médico o farmacéutico.',
      )}
    </Notice>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  )
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-slate-500" role="status">
      <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" />
      {label}
    </span>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">{children}</p>
}

export function Footer() {
  const { tr } = useLang()
  return (
    <footer className="no-print mx-auto max-w-6xl px-4 py-10 text-xs text-slate-500">
      <p>
        {tr(
          `${BRAND.name} is a hackathon prototype. All patients, medical groups and prices shown are fictional demo data. It does not give diagnoses or medical advice; in an emergency call your local emergency number.`,
          `${BRAND.name} es un prototipo de hackathon. Todos los pacientes, grupos médicos y precios son datos ficticios de demostración. No da diagnósticos ni consejo médico; en una emergencia llame al número de emergencias local.`,
        )}
      </p>
    </footer>
  )
}
