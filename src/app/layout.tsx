import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Providers } from './providers'
import { BRAND } from '@/lib/brand'

export const metadata: Metadata = {
  title: { default: BRAND.name, template: `%s · ${BRAND.name}` },
  description: BRAND.tagline.en,
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  themeColor: '#0f7667',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body className="min-h-dvh">
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
