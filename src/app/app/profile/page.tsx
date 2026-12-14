'use client'

import { useEffect, useState, type FormEvent } from 'react'
import { ListEditor, type FieldDef } from '@/components/ListEditor'
import { Field, Notice, PageTitle } from '@/components/ui'
import { backend, errorMessage } from '@/lib/backend'
import { code } from '@/lib/passport'
import { useLang } from '@/lib/i18n'

type Profile = {
  full_name: string
  date_of_birth: string
  sex: string
  blood_type: string
  height_cm: string
  weight_kg: string
  preferred_language: 'en' | 'es'
  country: string
  notes: string
}

const EMPTY: Profile = { full_name: '', date_of_birth: '', sex: 'unspecified', blood_type: 'unknown', height_cm: '', weight_kg: '', preferred_language: 'en', country: '', notes: '' }

const ALLERGY_FIELDS: FieldDef[] = [
  { key: 'substance', en: 'Substance', es: 'Sustancia', required: true, placeholder: ['e.g. Penicillin', 'p. ej. Penicilina'] },
  { key: 'reaction', en: 'Reaction', es: 'Reacción', max: 500 },
  { key: 'severity', en: 'Severity', es: 'Gravedad', type: 'select', options: ['unknown', 'mild', 'moderate', 'severe', 'life_threatening'] },
]
const CONDITION_FIELDS: FieldDef[] = [
  { key: 'name', en: 'Condition', es: 'Padecimiento', required: true },
  { key: 'since', en: 'Since (year)', es: 'Desde (año)', max: 40 },
  { key: 'status', en: 'Status', es: 'Estado', type: 'select', options: ['active', 'resolved'] },
  { key: 'notes', en: 'Notes', es: 'Notas', max: 1000 },
]
const SURGERY_FIELDS: FieldDef[] = [
  { key: 'procedure', en: 'Procedure', es: 'Procedimiento', required: true },
  { key: 'performed_on', en: 'Date', es: 'Fecha', type: 'date' },
  { key: 'facility', en: 'Hospital', es: 'Hospital' },
  { key: 'notes', en: 'Notes', es: 'Notas', max: 1000 },
]
const CONTACT_FIELDS: FieldDef[] = [
  { key: 'name', en: 'Name', es: 'Nombre', required: true },
  { key: 'relationship', en: 'Relationship', es: 'Parentesco', max: 80 },
  { key: 'phone', en: 'Phone', es: 'Teléfono', type: 'tel', max: 40 },
  { key: 'email', en: 'Email', es: 'Correo', type: 'email' },
  { key: 'language', en: 'Language', es: 'Idioma', type: 'select', options: ['en', 'es'] },
]

export default function ProfilePage() {
  const { tr, lang } = useLang()
  const [profile, setProfile] = useState<Profile>(EMPTY)
  const [status, setStatus] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    backend()
      .from('profiles')
      .select('full_name, date_of_birth, sex, blood_type, height_cm, weight_kg, preferred_language, country, notes')
      .maybeSingle()
      .then(({ data }) => {
        if (!data) return
        const row = data as Record<string, unknown>
        setProfile(Object.fromEntries(Object.entries(EMPTY).map(([k, v]) => [k, row[k] == null ? v : String(row[k])])) as Profile)
      })
  }, [])

  const set = (key: keyof Profile) => (event: { target: { value: string } }) => setProfile({ ...profile, [key]: event.target.value })

  async function save(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setStatus(null)
    const { error } = await backend()
      .from('profiles')
      .upsert({
        full_name: profile.full_name.trim(),
        date_of_birth: profile.date_of_birth || null,
        sex: profile.sex,
        blood_type: profile.blood_type,
        height_cm: profile.height_cm ? Number(profile.height_cm) : null,
        weight_kg: profile.weight_kg ? Number(profile.weight_kg) : null,
        preferred_language: profile.preferred_language,
        country: profile.country.trim(),
        notes: profile.notes.trim(),
        updated_at: new Date().toISOString(),
      })
    setBusy(false)
    setStatus(error ? { tone: 'error', text: errorMessage(error, lang) } : { tone: 'ok', text: tr('Saved.', 'Guardado.') })
  }

  return (
    <>
      <PageTitle
        title={tr('Health profile', 'Perfil de salud')}
        subtitle={tr(
          'Write in your own language. When you publish your passport, the other language is added and you review it.',
          'Escriba en su idioma. Al publicar su pasaporte se agrega el otro idioma y usted lo revisa.',
        )}
      />
      <div className="space-y-6">
        <form onSubmit={save} className="card grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <h2 className="font-bold sm:col-span-2 lg:col-span-4">{tr('About you', 'Sobre usted')}</h2>
          <div className="sm:col-span-2">
            <Field label={tr('Full name', 'Nombre completo')}>
              <input className="input" value={profile.full_name} onChange={set('full_name')} maxLength={200} autoComplete="name" />
            </Field>
          </div>
          <Field label={tr('Date of birth', 'Fecha de nacimiento')}>
            <input className="input" type="date" value={profile.date_of_birth} onChange={set('date_of_birth')} />
          </Field>
          <Field label={tr('Sex', 'Sexo')}>
            <select className="input" value={profile.sex} onChange={set('sex')}>
              {['unspecified', 'female', 'male', 'intersex', 'other'].map((o) => (
                <option key={o} value={o}>{code(o, lang)}</option>
              ))}
            </select>
          </Field>
          <Field label={tr('Blood type', 'Tipo de sangre')}>
            <select className="input" value={profile.blood_type} onChange={set('blood_type')}>
              {['unknown', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((o) => (
                <option key={o} value={o}>{o === 'unknown' ? code(o, lang) : o}</option>
              ))}
            </select>
          </Field>
          <Field label={tr('Height (cm)', 'Estatura (cm)')}>
            <input className="input" type="number" min={30} max={260} step="0.1" value={profile.height_cm} onChange={set('height_cm')} />
          </Field>
          <Field label={tr('Weight (kg)', 'Peso (kg)')}>
            <input className="input" type="number" min={1} max={400} step="0.1" value={profile.weight_kg} onChange={set('weight_kg')} />
          </Field>
          <Field label={tr('I write in', 'Escribo en')}>
            <select className="input" value={profile.preferred_language} onChange={set('preferred_language')}>
              <option value="en">English</option>
              <option value="es">Español</option>
            </select>
          </Field>
          <Field label={tr('Country', 'País')}>
            <input className="input" value={profile.country} onChange={set('country')} maxLength={80} autoComplete="country-name" />
          </Field>
          <div className="sm:col-span-2 lg:col-span-3">
            <Field label={tr('Other notes for a doctor', 'Otras notas para un médico')}>
              <input className="input" value={profile.notes} onChange={set('notes')} maxLength={2000} />
            </Field>
          </div>
          <div className="flex items-end">
            <button className="btn w-full" disabled={busy}>{tr('Save', 'Guardar')}</button>
          </div>
          {status && <div className="sm:col-span-2 lg:col-span-4"><Notice tone={status.tone}>{status.text}</Notice></div>}
        </form>

        <ListEditor table="allergies" fields={ALLERGY_FIELDS} title={tr('Allergies', 'Alergias')} emptyText={tr('No allergies recorded.', 'Sin alergias registradas.')} />
        <ListEditor table="conditions" fields={CONDITION_FIELDS} title={tr('Conditions', 'Padecimientos')} emptyText={tr('No conditions recorded.', 'Sin padecimientos registrados.')} />
        <ListEditor table="surgeries" fields={SURGERY_FIELDS} title={tr('Past surgeries', 'Cirugías previas')} emptyText={tr('No surgeries recorded.', 'Sin cirugías registradas.')} />
        <ListEditor id="contacts" table="emergency_contacts" fields={CONTACT_FIELDS} title={tr('Emergency contacts', 'Contactos de emergencia')} emptyText={tr('No emergency contacts yet.', 'Aún no hay contactos de emergencia.')} />
      </div>
    </>
  )
}
