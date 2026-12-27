'use client'

import type { Bi } from './passport'

export type Package = {
  id: number
  slug: string
  specialty: string
  title_en: string
  title_es: string
  summary_en: string
  summary_es: string
  includes_en: string[]
  includes_es: string[]
  nights: number
  price_usd: number
  is_demo: boolean
}

export const PACKAGE_COLUMNS = 'id, slug, specialty, title_en, title_es, summary_en, summary_es, includes_en, includes_es, nights, price_usd, is_demo'

export type Doctor = {
  id: number
  slug: string
  display_name: string
  specialty: string
  credential_label: string
  certifications_en: string[]
  certifications_es: string[]
  bio_en: string
  bio_es: string
  photo_url: string
  is_demo: boolean
}

export const DOCTOR_COLUMNS = 'id, slug, display_name, specialty, credential_label, certifications_en, certifications_es, bio_en, bio_es, photo_url, is_demo'

export const SPECIALTY: Record<string, Bi> = {
  plastic_surgery: { en: 'Plastic & reconstructive surgery', es: 'Cirugía plástica y reconstructiva' },
  orthopedics: { en: 'Orthopedics', es: 'Ortopedia' },
  dentistry: { en: 'Dentistry', es: 'Odontología' },
}

export const STATUS: Record<string, Bi & { style: string }> = {
  new: { en: 'New', es: 'Nueva', style: 'bg-sky-100 text-sky-800' },
  reviewing: { en: 'Under review', es: 'En revisión', style: 'bg-amber-100 text-amber-900' },
  scheduled: { en: 'Scheduled', es: 'Agendada', style: 'bg-emerald-100 text-emerald-800' },
  completed: { en: 'Completed', es: 'Completada', style: 'bg-slate-200 text-slate-800' },
  cancelled: { en: 'Cancelled', es: 'Cancelada', style: 'bg-red-100 text-red-800' },
}

/** Post-operative summary written by the team: free text in both languages. */
export type PostopContent = {
  written_in: 'en' | 'es'
  procedure: Bi
  summary: Bi
  care_instructions: Bi
  follow_up: Bi
}
