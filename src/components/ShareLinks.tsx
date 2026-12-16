'use client'

import QRCode from 'qrcode'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { backend, errorMessage } from '@/lib/backend'
import { formatDateTime, useLang } from '@/lib/i18n'
import { EMERGENCY_DEFAULT, SECTION_KEYS, SECTION_LABEL, shareUrl, type SectionKey } from '@/lib/passport'
import { Empty, Field, Notice, Spinner } from './ui'

type Link = { id: number; kind: 'passport' | 'emergency'; token: string; fields: string[]; label: string; active: boolean; expires_at: string | null; revoked_at: string | null; created_at: string }
type Access = { share_id: number; accessed_at: string; viewer_language: string }

export function Qr({ value, size = 180, label }: { value: string; size?: number; label: string }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(value, { width: size * 2, margin: 1, errorCorrectionLevel: 'M' }).then(setSrc, () => setSrc(''))
  }, [value, size])
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} width={size} height={size} alt={label} className="rounded-lg border border-slate-200 bg-white" /> : <div style={{ width: size, height: size }} />
}

/** The patient's share links of one kind: create with chosen sections, show QR, switch off, delete. */
export function ShareLinks({ kind, hasPassport }: { kind: 'passport' | 'emergency'; hasPassport: boolean }) {
  const { tr, lang } = useLang()
  const [links, setLinks] = useState<Link[] | null>(null)
  const [access, setAccess] = useState<Access[]>([])
  const [fields, setFields] = useState<SectionKey[]>(kind === 'emergency' ? EMERGENCY_DEFAULT : SECTION_KEYS.filter((k) => k !== 'emergency_contacts'))
  const [label, setLabel] = useState('')
  const [days, setDays] = useState(kind === 'emergency' ? '0' : '30')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<number | null>(null)

  const load = useCallback(async () => {
    const db = backend()
    const [l, a] = await Promise.all([
      db.from('share_links').select('id, kind, token, fields, label, active, expires_at, revoked_at, created_at').eq('kind', kind).order('created_at', { ascending: false }),
      db.from('share_access_log').select('share_id, accessed_at, viewer_language').eq('kind', kind).order('accessed_at', { ascending: false }).limit(50),
    ])
    if (l.error) return setError(errorMessage(l.error, lang))
    setLinks((l.data ?? []) as Link[])
    setAccess((a.data ?? []) as Access[])
  }, [kind, lang])

  useEffect(() => {
    load()
  }, [load])

  async function create(event: FormEvent) {
    event.preventDefault()
    setError('')
    const expires = Number(days) > 0 ? new Date(Date.now() + Number(days) * 86_400_000).toISOString() : null
    const { error } = await backend().from('share_links').insert({ kind, fields, label: label.trim().slice(0, 120), active: true, expires_at: expires })
    if (error) return setError(errorMessage(error, lang))
    setLabel('')
    load()
  }

  async function setActive(link: Link, active: boolean) {
    const { error } = await backend()
      .from('share_links')
      .update(active ? { active: true } : { active: false, revoked_at: new Date().toISOString() })
      .eq('id', link.id)
    if (error) return setError(errorMessage(error, lang))
    load()
  }

  async function updateFields(link: Link, next: string[]) {
    const { error } = await backend().from('share_links').update({ fields: next }).eq('id', link.id)
    if (error) return setError(errorMessage(error, lang))
    load()
  }

  async function remove(link: Link) {
    const { error } = await backend().from('share_links').delete().eq('id', link.id)
    if (error) return setError(errorMessage(error, lang))
    load()
  }

  async function copy(link: Link) {
    await navigator.clipboard.writeText(shareUrl(link.kind, link.token)).catch(() => undefined)
    setCopied(link.id)
    setTimeout(() => setCopied(null), 2000)
  }

  const toggleField = (key: SectionKey) => setFields((list) => (list.includes(key) ? list.filter((k) => k !== key) : [...list, key]))
  const isLive = (l: Link) => l.active && !l.revoked_at && (!l.expires_at || new Date(l.expires_at) > new Date())
  const printableLink = kind === 'emergency' ? links?.find(isLive) : undefined

  return (
    <div className="space-y-6">
      {printableLink && (
        <div className="print-only hidden">
          <div className="mx-auto flex w-[85mm] flex-col items-center gap-3 rounded-2xl border-2 border-slate-900 p-4 text-center">
            <p className="text-sm font-black uppercase tracking-wide">
              {tr('Scan in case of emergency', 'Escanee en caso de emergencia')}
            </p>
            <Qr value={shareUrl(printableLink.kind, printableLink.token)} size={160} label={tr('Emergency QR code', 'Código QR de emergencia')} />
            <p className="text-xs font-semibold">
              {tr('This is an important medical document. Please handle it with care.', 'Este es un documento médico importante. Por favor trátelo con cuidado.')}
            </p>
            <p className="text-[10px] text-slate-600">
              {tr('Carry this card in your wallet or ID holder.', 'Lleve esta tarjeta en su cartera o portadocumentos.')}
            </p>
          </div>
        </div>
      )}
      <div className={kind === 'emergency' ? 'no-print space-y-6' : 'space-y-6'}>
      {!hasPassport && (
        <Notice tone="warn">
          {tr('Publish your passport first: links show the sections of your latest published passport.', 'Primero publique su pasaporte: los enlaces muestran las secciones de su último pasaporte publicado.')}
        </Notice>
      )}
      <form onSubmit={create} className="card space-y-4">
        <h2 className="font-bold">{kind === 'emergency' ? tr('New emergency QR', 'Nuevo QR de emergencia') : tr('New share link', 'Nuevo enlace para compartir')}</h2>
        <fieldset>
          <legend className="label">{tr('What it shows', 'Qué muestra')}</legend>
          <div className="flex flex-wrap gap-2">
            {SECTION_KEYS.map((key) => (
              <label key={key} className={`cursor-pointer rounded-xl border px-3 py-1.5 text-sm ${fields.includes(key) ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-slate-300 text-slate-600'}`}>
                <input type="checkbox" className="sr-only" checked={fields.includes(key)} onChange={() => toggleField(key)} />
                {fields.includes(key) ? '✓ ' : ''}
                {SECTION_LABEL[key][lang]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={tr('Label (only you see it)', 'Etiqueta (solo usted la ve)')}>
            <input className="input" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={kind === 'emergency' ? tr('Wallet card', 'Tarjeta de cartera') : tr('For the surgical team', 'Para el equipo quirúrgico')} />
          </Field>
          <Field label={tr('Expires', 'Vence')}>
            <select className="input" value={days} onChange={(e) => setDays(e.target.value)}>
              <option value="1">{tr('In 1 day', 'En 1 día')}</option>
              <option value="7">{tr('In 7 days', 'En 7 días')}</option>
              <option value="30">{tr('In 30 days', 'En 30 días')}</option>
              <option value="0">{tr('Never (until I switch it off)', 'Nunca (hasta que lo apague)')}</option>
            </select>
          </Field>
          <div className="flex items-end">
            <button className="btn w-full" disabled={fields.length === 0}>{tr('Create', 'Crear')}</button>
          </div>
        </div>
        {kind === 'emergency' && (
          <p className="text-xs text-slate-500">
            {tr(
              'Anyone who scans this QR sees the sections above, and your emergency contacts are alerted (simulated in this demo: the alert is recorded and shown on your home page).',
              'Quien escanee este QR verá las secciones de arriba, y se avisa a sus contactos de emergencia (simulado en esta demo: la alerta se registra y aparece en su inicio).',
            )}
          </p>
        )}
        {error && <Notice tone="error">{error}</Notice>}
      </form>

      <section className="space-y-4">
        {links === null ? (
          <Spinner />
        ) : links.length === 0 ? (
          <Empty>{tr('No links yet.', 'Aún no hay enlaces.')}</Empty>
        ) : (
          links.map((link) => {
            const live = isLive(link)
            const opens = access.filter((a) => a.share_id === link.id)
            const url = shareUrl(link.kind, link.token)
            return (
              <article key={link.id} className={`card flex flex-col gap-4 sm:flex-row ${live ? '' : 'opacity-70'}`}>
                <div className="shrink-0">
                  {live ? <Qr value={url} label={tr('QR code for this link', 'Código QR de este enlace')} /> : (
                    <div className="flex h-[180px] w-[180px] items-center justify-center rounded-lg border border-dashed border-slate-300 text-center text-sm text-slate-500">{tr('Switched off', 'Apagado')}</div>
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-2 text-sm">
                  <p className="font-semibold">
                    {link.label || (kind === 'emergency' ? tr('Emergency QR', 'QR de emergencia') : tr('Share link', 'Enlace'))}
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-semibold ${live ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                      {live ? tr('On', 'Activo') : link.revoked_at ? tr('Switched off', 'Apagado') : link.active ? tr('Expired', 'Vencido') : tr('Off', 'Apagado')}
                    </span>
                  </p>
                  <p className="text-slate-600">
                    {tr('Created', 'Creado')} {formatDateTime(link.created_at, lang)}
                    {link.expires_at && ` · ${tr('expires', 'vence')} ${formatDateTime(link.expires_at, lang)}`}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {SECTION_KEYS.map((key) => {
                      const on = link.fields.includes(key)
                      return (
                        <button
                          key={key}
                          type="button"
                          title={tr('Click to show or hide this section', 'Clic para mostrar u ocultar esta sección')}
                          onClick={() => updateFields(link, on ? link.fields.filter((f) => f !== key) : [...link.fields, key])}
                          className={`rounded-full px-2 py-0.5 text-xs ${on ? 'bg-brand-100 text-brand-900' : 'bg-slate-100 text-slate-400 line-through'}`}
                        >
                          {SECTION_LABEL[key][lang]}
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-slate-600">
                    {opens.length === 0
                      ? tr('Not opened yet.', 'Aún no se ha abierto.')
                      : `${tr('Opened', 'Abierto')} ${opens.length}× · ${tr('last', 'último')} ${formatDateTime(opens[0].accessed_at, lang)}`}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {live && (
                      <>
                        <button type="button" className="btn-ghost px-3 py-1.5" onClick={() => copy(link)}>{copied === link.id ? tr('Copied', 'Copiado') : tr('Copy link', 'Copiar enlace')}</button>
                        <a className="btn-ghost px-3 py-1.5" href={url} target="_blank" rel="noreferrer">{tr('Open', 'Abrir')}</a>
                      </>
                    )}
                    {live ? (
                      <button type="button" className="btn-danger" onClick={() => setActive(link, false)}>{tr('Switch off now', 'Apagar ahora')}</button>
                    ) : (
                      <button type="button" className="btn-danger" onClick={() => remove(link)}>{tr('Delete', 'Eliminar')}</button>
                    )}
                  </div>
                </div>
              </article>
            )
          })
        )}
      </section>
      </div>
    </div>
  )
}
