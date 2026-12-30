import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import { APP_DESCRIPTION, APP_NAME } from './src/config/app.ts'
import { assertPublicKey } from './src/config/checkKey.ts'

const fingerprint = (file: string) =>
  `sha384-${createHash('sha384').update(readFileSync(file)).digest('base64')}`

export default defineConfig(({ mode }) => {
  assertPublicKey(loadEnv(mode, process.cwd()).VITE_SUPABASE_PUBLISHABLE_KEY)
  let outDir = ''
  return {
    plugins: [
      react(),
      {
        name: 'app-name-in-html',
        configResolved: (config) => {
          outDir = resolve(config.root, config.build.outDir)
        },
        transformIndexHtml: (html) =>
          html.replaceAll('%APP_NAME%', APP_NAME).replaceAll('%APP_DESCRIPTION%', APP_DESCRIPTION),
      },
      VitePWA({
        // The app asks before refreshing, so an update never interrupts a form.
        registerType: 'prompt',
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          // The name of the offline copy. A new name makes every device download
          // it again, which repairs copies that were saved broken.
          cacheId: 'v2',
          // While a new version is going live, a file can be missing for a moment.
          // The server then sends the home page in its place, and without this
          // fingerprint it would be saved as, for example, the stylesheet. With it,
          // the device keeps the old version and tries again at the next visit.
          // Not for index.html, because hosting services may add to it.
          manifestTransforms: [
            (entries) => ({
              manifest: entries.map((entry) =>
                entry.url.startsWith('assets/')
                  ? { ...entry, integrity: fingerprint(resolve(outDir, entry.url)) }
                  : entry,
              ),
            }),
          ],
        },
        manifest: {
          id: '/',
          name: APP_NAME,
          short_name: APP_NAME,
          description: APP_DESCRIPTION,
          display: 'standalone',
          background_color: '#F5F3EF',
          theme_color: '#F5F3EF',
          icons: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
      }),
    ],
    test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
  }
})
