'use client'

import Link from 'next/link'
import { AppHeader, Footer } from '@/components/ui'
import { BRAND } from '@/lib/brand'
import { useAuth } from '@/lib/auth'
import { useLang } from '@/lib/i18n'

const FEATURES: { icon: string; en: [string, string]; es: [string, string] }[] = [
  { icon: '🩺', en: ['Health profile', 'Allergies, medications, surgeries, blood type and emergency contacts in one place.'], es: ['Perfil de salud', 'Alergias, medicamentos, cirugías, tipo de sangre y contactos de emergencia en un solo lugar.'] },
  { icon: '📷', en: ['Prescription photo', 'Take a photo; the app proposes medication, dose and schedule. You confirm every line.'], es: ['Foto de la receta', 'Tome una foto; la app propone medicamento, dosis y horario. Usted confirma cada línea.'] },
  { icon: '🧪', en: ['Labs in plain words', 'Each result explained simply against the range on your report. Never a diagnosis.'], es: ['Análisis en palabras simples', 'Cada resultado explicado de forma simple frente al rango de su reporte. Nunca un diagnóstico.'] },
  { icon: '📝', en: ['Prepare my visit', 'Write how you feel; get an ordered summary for your doctor, in English and Spanish.'], es: ['Preparar mi consulta', 'Escriba cómo se siente; obtenga un resumen ordenado para su médico, en inglés y español.'] },
  { icon: '🛂', en: ['Health passport', 'A bilingual EN↔ES record you share by QR, and switch off whenever you want.'], es: ['Pasaporte de salud', 'Un expediente bilingüe EN↔ES que comparte por QR y apaga cuando quiera.'] },
  { icon: '🚑', en: ['Emergency QR', 'You choose what it shows. When scanned, your emergency contacts are alerted.'], es: ['QR de emergencia', 'Usted elige qué muestra. Al escanearlo, se avisa a sus contactos de emergencia.'] },
  { icon: '✈️', en: ['Care packages', 'One price, one request: surgeon, anesthesiologist, OR, lodging and transport.'], es: ['Paquetes de atención', 'Un precio, una solicitud: cirujano, anestesiólogo, quirófano, hospedaje y transporte.'] },
  { icon: '🥗', en: ['Diet planner', 'Plan meals for your recovery or diet and keep the grocery list next to them.'], es: ['Plan de dieta', 'Planee comidas para su recuperación o dieta y tenga la lista del súper al lado.'] },
]

export default function Home() {
  const { tr, lang } = useLang()
  const { user } = useAuth()
  return (
    <>
      <AppHeader area="public" />
      <main className="mx-auto max-w-6xl px-4">
        <section className="grid gap-10 py-14 md:grid-cols-[1.2fr_1fr] md:items-center">
          <div>
            <p className="demo-badge mb-4">{tr('Hackathon prototype · demo data only', 'Prototipo de hackathon · solo datos de demostración')}</p>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-brand-900 md:text-5xl">{BRAND.tagline[lang]}</h1>
            <p className="mt-4 max-w-xl text-lg text-slate-600">
              {tr(
                'Keep your health record, read prescriptions and lab results in plain words, and travel for care with a passport your medical team can read in their own language.',
                'Guarde su expediente, lea recetas y análisis en palabras simples, y viaje para atenderse con un pasaporte que su equipo médico puede leer en su propio idioma.',
              )}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={user ? '/app' : '/login?mode=signup'} className="btn px-5 py-3 text-base">
                {user ? tr('Open my passport', 'Abrir mi pasaporte') : tr('Create my passport', 'Crear mi pasaporte')}
              </Link>
              <Link href="/clinic" className="btn-ghost px-5 py-3 text-base">
                {tr('See care packages', 'Ver paquetes de atención')}
              </Link>
            </div>
          </div>
          <div className="card relative overflow-hidden">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-100" aria-hidden />
            <p className="label relative">{tr('Health passport', 'Pasaporte de salud')}</p>
            <p className="relative text-xl font-bold">Sarah Thompson <span className="demo-badge ml-1 align-middle">demo</span></p>
            <dl className="relative mt-4 grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-slate-500">{tr('Blood type', 'Tipo de sangre')}</dt><dd className="font-semibold">O+</dd></div>
              <div><dt className="text-slate-500">{tr('Allergies', 'Alergias')}</dt><dd className="font-semibold text-red-700">{tr('Penicillin (severe)', 'Penicilina (grave)')}</dd></div>
              <div><dt className="text-slate-500">{tr('Medications', 'Medicamentos')}</dt><dd className="font-semibold">Lisinopril 10 mg</dd></div>
              <div><dt className="text-slate-500">{tr('Languages', 'Idiomas')}</dt><dd className="font-semibold">EN ↔ ES</dd></div>
            </dl>
          </div>
        </section>

        <section aria-labelledby="features" className="pb-12">
          <h2 id="features" className="mb-5 text-xl font-bold">{tr('What it does', 'Qué hace')}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((feature) => {
              const [title, text] = feature[lang]
              return (
                <li key={title} className="card">
                  <span aria-hidden className="text-2xl">{feature.icon}</span>
                  <h3 className="mt-2 font-semibold">{title}</h3>
                  <p className="mt-1 text-sm text-slate-600">{text}</p>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="card mb-6 bg-brand-50">
          <h2 className="font-bold text-brand-900">{tr('Your data, your control', 'Sus datos, bajo su control')}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-brand-900">
            <li>{tr('Only you can read your record. Each QR shows only the sections you pick, and you can switch it off at any time.', 'Solo usted puede leer su expediente. Cada QR muestra solo las secciones que elija, y puede apagarlo cuando quiera.')}</li>
            <li>{tr('Photos are read and discarded: they are never stored.', 'Las fotos se leen y se descartan: nunca se guardan.')}</li>
            <li>{tr('Assisted reads are help, not diagnosis: you confirm every line.', 'Las lecturas asistidas son ayuda, no diagnóstico: usted confirma cada línea.')}</li>
          </ul>
        </section>
      </main>
      <Footer />
    </>
  )
}
