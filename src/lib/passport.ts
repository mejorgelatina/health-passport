'use client'

import { backend } from './backend'
import type { Lang } from './i18n'

// A passport is a bilingual snapshot of the patient's record. Free text is stored
// as { en, es }: the patient writes in one language, the other is translated and
// reviewed by the patient before publishing. Coded values (severity, route...) are
// stored as codes and labeled in the reader's language.

export type Bi = { en: string; es: string }

export type ConsultSummary = {
  main_concern: string
  timeline: string
  symptoms: string[]
  what_helps: string
  what_worsens: string
  medications_mentioned: string[]
  questions_for_doctor: string[]
}

export type PassportSections = {
  basics?: {
    date_of_birth: string | null
    sex: string | null
    blood_type: string | null
    height_cm: number | null
    weight_kg: number | null
    country: string
    preferred_language: Lang
    notes: Bi
  }
  allergies?: { substance: Bi; reaction: Bi; severity: string }[]
  medications?: { name: string; dose: Bi | string; frequency: Bi; times: string[]; route: string; instructions: Bi }[]
  conditions?: { name: Bi; since: string; status: string; notes: Bi }[]
  surgeries?: { procedure: Bi; performed_on: string | null; facility: string; notes: Bi }[]
  emergency_contacts?: { name: string; relationship: Bi; phone: string; email: string; language: Lang }[]
  labs?: { taken_on: string | null; test_name: string; value_text: string; unit: string; ref_text: string; flag: string; explanation: Bi }[]
  consult?: { title: string; visit_date: string | null; summary: { en: ConsultSummary; es: ConsultSummary } } | null
}

export type SectionKey = keyof PassportSections

export const SECTION_KEYS: SectionKey[] = ['basics', 'allergies', 'medications', 'conditions', 'surgeries', 'emergency_contacts', 'labs', 'consult']

/** What an emergency card shows unless the patient changes it. */
export const EMERGENCY_DEFAULT: SectionKey[] = ['basics', 'allergies', 'medications', 'conditions', 'emergency_contacts']

export type PassportContent = {
  version: 1
  languages: Lang[]
  source_language: Lang
  patient: { name: string }
  sections: PassportSections
}

export const SECTION_LABEL: Record<SectionKey, Bi> = {
  basics: { en: 'Basics', es: 'Datos básicos' },
  allergies: { en: 'Allergies', es: 'Alergias' },
  medications: { en: 'Medications', es: 'Medicamentos' },
  conditions: { en: 'Conditions', es: 'Padecimientos' },
  surgeries: { en: 'Surgeries', es: 'Cirugías' },
  emergency_contacts: { en: 'Emergency contacts', es: 'Contactos de emergencia' },
  labs: { en: 'Lab results', es: 'Resultados de laboratorio' },
  consult: { en: 'Visit summary', es: 'Resumen para la consulta' },
}

export const CODE_LABEL: Record<string, Bi> = {
  mild: { en: 'Mild', es: 'Leve' },
  moderate: { en: 'Moderate', es: 'Moderada' },
  severe: { en: 'Severe', es: 'Grave' },
  life_threatening: { en: 'Life-threatening', es: 'Pone en riesgo la vida' },
  unknown: { en: 'Unknown', es: 'Desconocido' },
  oral: { en: 'By mouth', es: 'Vía oral' },
  topical: { en: 'On the skin', es: 'Tópica' },
  injection: { en: 'Injection', es: 'Inyección' },
  inhaled: { en: 'Inhaled', es: 'Inhalada' },
  sublingual: { en: 'Under the tongue', es: 'Sublingual' },
  other: { en: 'Other', es: 'Otra' },
  female: { en: 'Female', es: 'Femenino' },
  male: { en: 'Male', es: 'Masculino' },
  intersex: { en: 'Intersex', es: 'Intersexual' },
  unspecified: { en: 'Prefer not to say', es: 'Prefiere no decir' },
  active: { en: 'Active', es: 'Activo' },
  resolved: { en: 'Resolved', es: 'Resuelto' },
  low: { en: 'Below range', es: 'Debajo del rango' },
  normal: { en: 'In range', es: 'Dentro del rango' },
  high: { en: 'Above range', es: 'Arriba del rango' },
  abnormal: { en: 'Outside range', es: 'Fuera de rango' },
}

export const code = (value: string | null | undefined, lang: Lang) => (value ? (CODE_LABEL[value]?.[lang] ?? value) : '')

/** Reads the text in the wanted language, falling back to the other one. */
export const pick = (value: Bi | undefined | null, lang: Lang) => (value ? value[lang] || value[lang === 'en' ? 'es' : 'en'] || '' : '')

// ---------- the patient's live record ----------

export type HealthRecord = {
  profile: {
    full_name: string
    date_of_birth: string | null
    sex: string | null
    blood_type: string | null
    height_cm: number | null
    weight_kg: number | null
    preferred_language: Lang
    country: string
    notes: string
  } | null
  allergies: { id: number; substance: string; reaction: string; severity: string }[]
  medications: { id: number; name: string; dose: string; frequency: string; times: string[]; route: string; instructions: string; active: boolean }[]
  conditions: { id: number; name: string; since: string; status: string; notes: string }[]
  surgeries: { id: number; procedure: string; performed_on: string | null; facility: string; notes: string }[]
  emergency_contacts: { id: number; name: string; relationship: string; phone: string; email: string; language: Lang }[]
  labs: { id: number; taken_on: string | null; test_name: string; value_text: string; unit: string; ref_text: string; flag: string; explanation_en: string; explanation_es: string }[]
  consult: { id: number; title: string; visit_date: string | null; structured: { en: ConsultSummary; es: ConsultSummary } | null } | null
}

export async function loadRecord(): Promise<HealthRecord> {
  const db = backend()
  const [profile, allergies, medications, conditions, surgeries, contacts, labs, consult] = await Promise.all([
    db.from('profiles').select('full_name, date_of_birth, sex, blood_type, height_cm, weight_kg, preferred_language, country, notes').maybeSingle(),
    db.from('allergies').select('id, substance, reaction, severity').order('id'),
    db.from('medications').select('id, name, dose, frequency, times, route, instructions, active').order('id'),
    db.from('conditions').select('id, name, since, status, notes').order('id'),
    db.from('surgeries').select('id, procedure, performed_on, facility, notes').order('id'),
    db.from('emergency_contacts').select('id, name, relationship, phone, email, language').order('id'),
    db.from('lab_results').select('id, taken_on, test_name, value_text, unit, ref_text, flag, explanation_en, explanation_es').order('taken_on', { ascending: false, nullsFirst: false }).limit(40),
    db.from('consult_notes').select('id, title, visit_date, structured').order('created_at', { ascending: false }).limit(1).maybeSingle(),
  ])
  const failed = [profile, allergies, medications, conditions, surgeries, contacts, labs, consult].find((r) => r.error)
  if (failed?.error) throw failed.error
  return {
    profile: profile.data as HealthRecord['profile'],
    allergies: (allergies.data ?? []) as HealthRecord['allergies'],
    medications: (medications.data ?? []) as HealthRecord['medications'],
    conditions: (conditions.data ?? []) as HealthRecord['conditions'],
    surgeries: (surgeries.data ?? []) as HealthRecord['surgeries'],
    emergency_contacts: (contacts.data ?? []) as HealthRecord['emergency_contacts'],
    labs: (labs.data ?? []) as HealthRecord['labs'],
    consult: (consult.data ?? null) as HealthRecord['consult'],
  }
}

/** The free-text fields to translate, keyed by where they sit in the record. */
export function translatableTexts(record: HealthRecord): Record<string, string> {
  const texts: Record<string, string> = {}
  const add = (key: string, value: string | null | undefined) => {
    if (value && value.trim()) texts[key] = value.trim()
  }
  add('profile.notes', record.profile?.notes)
  record.allergies.forEach((a) => (add(`allergies.${a.id}.substance`, a.substance), add(`allergies.${a.id}.reaction`, a.reaction)))
  record.medications.filter((m) => m.active).forEach((m) => (add(`medications.${m.id}.dose`, m.dose), add(`medications.${m.id}.frequency`, m.frequency), add(`medications.${m.id}.instructions`, m.instructions)))
  record.conditions.forEach((c) => (add(`conditions.${c.id}.name`, c.name), add(`conditions.${c.id}.notes`, c.notes)))
  record.surgeries.forEach((s) => (add(`surgeries.${s.id}.procedure`, s.procedure), add(`surgeries.${s.id}.notes`, s.notes)))
  record.emergency_contacts.forEach((c) => add(`emergency_contacts.${c.id}.relationship`, c.relationship))
  return texts
}

/** Builds the snapshot from the record, the patient's language and the reviewed translations. */
export function buildContent(record: HealthRecord, source: Lang, translations: Record<string, string>): PassportContent {
  const target: Lang = source === 'en' ? 'es' : 'en'
  const bi = (key: string, value: string | null | undefined): Bi => {
    const original = (value ?? '').trim()
    const translated = (translations[key] ?? original).trim()
    return source === 'en' ? { en: original, es: translated } : { en: translated, es: original }
  }
  const p = record.profile
  return {
    version: 1,
    languages: [source, target],
    source_language: source,
    patient: { name: p?.full_name ?? '' },
    sections: {
      basics: {
        date_of_birth: p?.date_of_birth ?? null,
        sex: p?.sex ?? null,
        blood_type: p?.blood_type ?? null,
        height_cm: p?.height_cm ?? null,
        weight_kg: p?.weight_kg ?? null,
        country: p?.country ?? '',
        preferred_language: p?.preferred_language ?? source,
        notes: bi('profile.notes', p?.notes),
      },
      allergies: record.allergies.map((a) => ({
        substance: bi(`allergies.${a.id}.substance`, a.substance),
        reaction: bi(`allergies.${a.id}.reaction`, a.reaction),
        severity: a.severity,
      })),
      medications: record.medications
        .filter((m) => m.active)
        .map((m) => ({
          name: m.name,
          dose: bi(`medications.${m.id}.dose`, m.dose),
          frequency: bi(`medications.${m.id}.frequency`, m.frequency),
          times: m.times,
          route: m.route,
          instructions: bi(`medications.${m.id}.instructions`, m.instructions),
        })),
      conditions: record.conditions.map((c) => ({
        name: bi(`conditions.${c.id}.name`, c.name),
        since: c.since,
        status: c.status,
        notes: bi(`conditions.${c.id}.notes`, c.notes),
      })),
      surgeries: record.surgeries.map((s) => ({
        procedure: bi(`surgeries.${s.id}.procedure`, s.procedure),
        performed_on: s.performed_on,
        facility: s.facility,
        notes: bi(`surgeries.${s.id}.notes`, s.notes),
      })),
      emergency_contacts: record.emergency_contacts.map((c) => ({
        name: c.name,
        relationship: bi(`emergency_contacts.${c.id}.relationship`, c.relationship),
        phone: c.phone,
        email: c.email,
        language: c.language,
      })),
      labs: record.labs.map((l) => ({
        taken_on: l.taken_on,
        test_name: l.test_name,
        value_text: l.value_text,
        unit: l.unit,
        ref_text: l.ref_text,
        flag: l.flag,
        explanation: { en: l.explanation_en, es: l.explanation_es },
      })),
      consult: record.consult?.structured?.en && record.consult.structured.es
        ? { title: record.consult.title, visit_date: record.consult.visit_date, summary: record.consult.structured }
        : null,
    },
  }
}

export async function latestPassport(): Promise<{ id: number; content: PassportContent; created_at: string } | null> {
  const { data, error } = await backend().from('passports').select('id, content, created_at').order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  return (data as { id: number; content: PassportContent; created_at: string } | null) ?? null
}

export function shareUrl(kind: 'passport' | 'emergency', token: string): string {
  return `${window.location.origin}/${kind === 'emergency' ? 'e' : 'p'}/${token}`
}
