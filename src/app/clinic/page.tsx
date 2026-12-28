'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { AppHeader, Footer, Notice, Spinner } from '@/components/ui'
import { backend } from '@/lib/backend'
import { BRAND } from '@/lib/brand'
import { PACKAGE_COLUMNS, SPECIALTY, type Package } from '@/lib/clinic'
import { formatMoney, useLang } from '@/lib/i18n'

// Public page of the (fictional) medical group. Doctors are shown on the package
// detail page (RequestPackage), marked demo until the real team confirms their
// names/credentials for publication. Texts are reviewed before any real
// publication; prices are fictional and marked as demo.

export default function ClinicPage() {
  const { tr, lang } = useLang()
  const [packages, setPackages] = useState<Package[] | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    backend()
      .from('packages')
      .select(PACKAGE_COLUMNS)
      .order('sort')
      .then(({ data, error }) => (error ? setError(true) : setPackages((data ?? []) as Package[])))
  }, [])

  return (
    <>
      <AppHeader area="public" />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <section className="mb-10">
          <p className="demo-badge mb-3">{tr('Fictional medical group · demo', 'Grupo médico ficticio · demo')}</p>
          <h1 className="text-3xl font-extrabold tracking-tight text-brand-900 md:text-4xl">{BRAND.demoGroup}</h1>
          <p className="mt-2 text-slate-600">{BRAND.demoCity}, México</p>
          <p className="mt-4 max-w-3xl text-lg text-slate-700">
            {tr(
              'A multidisciplinary team (surgeons, anesthesiologists, nursing and a bilingual patient coordinator) that plans your whole stay: one price, one request. Your health passport arrives with your request, already translated.',
              'Un equipo multidisciplinario (cirujanos, anestesiólogos, enfermería y un coordinador bilingüe) que planea toda su estancia: un precio, una solicitud. Su pasaporte de salud llega con su solicitud, ya traducido.',
            )}
          </p>
          <ol className="mt-6 grid gap-3 sm:grid-cols-4">
            {[
              tr('Choose a package', 'Elija un paquete'),
              tr('Send one request with your passport', 'Envíe una solicitud con su pasaporte'),
              tr('The team reviews it in Spanish and schedules you', 'El equipo la revisa en español y le agenda'),
              tr('After surgery, your summary comes back in your language', 'Tras la cirugía, su resumen regresa en su idioma'),
            ].map((step, i) => (
              <li key={step} className="card flex gap-3 text-sm">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 font-bold text-white">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
        </section>

        <Notice tone="warn">
          {tr(
            'Demo: the group, the packages and the prices on this page are fictional. No request here reaches a real clinic.',
            'Demo: el grupo, los paquetes y los precios de esta página son ficticios. Ninguna solicitud llega a una clínica real.',
          )}
        </Notice>

        <section className="mt-6" aria-labelledby="packages">
          <h2 id="packages" className="mb-4 text-xl font-bold">{tr('Care packages', 'Paquetes de atención')}</h2>
          {error ? (
            <Notice tone="error">{tr('Packages could not be loaded.', 'No se pudieron cargar los paquetes.')}</Notice>
          ) : !packages ? (
            <Spinner />
          ) : (
            <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {packages.map((p) => (
                <li key={p.id} className="card flex flex-col">
                  <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">{SPECIALTY[p.specialty]?.[lang] ?? p.specialty}</p>
                  <h3 className="mt-1 text-lg font-bold">{lang === 'es' ? p.title_es : p.title_en}</h3>
                  <p className="mt-1 text-sm text-slate-600">{lang === 'es' ? p.summary_es : p.summary_en}</p>
                  <ul className="mt-3 flex-1 space-y-1 text-sm">
                    {(lang === 'es' ? p.includes_es : p.includes_en).map((item) => (
                      <li key={item} className="flex gap-2"><span aria-hidden className="text-brand-600">✓</span>{item}</li>
                    ))}
                  </ul>
                  <div className="mt-4 flex items-end justify-between gap-2 border-t border-slate-100 pt-4">
                    <div>
                      <p className="text-2xl font-extrabold">{formatMoney(Number(p.price_usd), lang)}</p>
                      <p className="text-xs text-slate-500">
                        {p.nights} {tr('nights', 'noches')} · USD {p.is_demo && <span className="demo-badge ml-1">{tr('demo price', 'precio demo')}</span>}
                      </p>
                    </div>
                    <Link href={`/clinic/${p.slug}`} className="btn">{tr('Request', 'Solicitar')}</Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <Footer />
    </>
  )
}
