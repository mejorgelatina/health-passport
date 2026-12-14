import type { NextConfig } from 'next'

// Amplify sets these two for every build and for `aws amplifygen3 local run`.
const backendUrl = process.env.AMPLIFY_BACKEND_URL ?? ''
const backendOrigin = (() => {
  try {
    return new URL(backendUrl).origin
  } catch {
    return ''
  }
})()

const csp = [
  "default-src 'self'",
  // Next.js inlines its bootstrap scripts.
  "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  `connect-src 'self' ${backendOrigin}`.trim(),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

const nextConfig: NextConfig = {
  env: {
    AMPLIFY_BACKEND_URL: backendUrl,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? '',
  },
  poweredByHeader: false,
  headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Frame-Options', value: 'DENY' },
          // Shared links carry a secret token in the URL: never send it on as a referrer.
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
        ],
      },
      {
        // Shared and emergency cards are not for search engines or shared caches.
        source: '/(p|e)/:token*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
          { key: 'Cache-Control', value: 'no-store' },
        ],
      },
    ]
  },
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
}

export default nextConfig
