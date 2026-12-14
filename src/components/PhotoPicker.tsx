'use client'

import { useId, useState } from 'react'
import { photoToJpegDataUrl } from '@/lib/image'
import { useLang } from '@/lib/i18n'

/** Take or choose a photo; it is shrunk in the browser and passed on as a JPEG data URL. */
export function PhotoPicker({ onPhoto, busy }: { onPhoto: (dataUrl: string) => void; busy?: boolean }) {
  const { tr } = useLang()
  const id = useId()
  const [preview, setPreview] = useState('')
  const [error, setError] = useState('')

  async function choose(file: File | undefined) {
    setError('')
    if (!file) return
    if (!file.type.startsWith('image/')) return setError(tr('Choose a photo (JPEG or PNG).', 'Elija una foto (JPEG o PNG).'))
    try {
      const dataUrl = await photoToJpegDataUrl(file)
      setPreview(dataUrl)
      onPhoto(dataUrl)
    } catch {
      setError(tr('This photo could not be opened. Try another one.', 'No se pudo abrir esta foto. Pruebe con otra.'))
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <label htmlFor={id} className={`btn cursor-pointer ${busy ? 'pointer-events-none opacity-50' : ''}`}>
        📷 {tr('Take or choose a photo', 'Tomar o elegir foto')}
      </label>
      <input
        id={id}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          choose(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt={tr('Selected photo', 'Foto elegida')} className="h-16 w-16 rounded-lg border border-slate-200 object-cover" />
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  )
}
