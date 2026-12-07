import process from 'node:process'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const THEME_COLOR = '#186256'
const BACKGROUND_COLOR = '#fbf8f3'

// El navegador ve la API en el mismo origen; se quita Origin para que el CORS del back
// no rechace puertos que no tiene en su lista (p. ej. el 4173 de preview).
// API_PROXY_TARGET permite apuntar a otro back local (por defecto el 8080).
const apiProxy = {
  '/api': {
    target: process.env.API_PROXY_TARGET ?? 'http://localhost:8080',
    changeOrigin: true,
    configure: (proxy) => {
      proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin'))
    },
  },
}

const pwa = VitePWA({
  registerType: 'prompt',
  injectRegister: false,
  includeManifestIcons: false,
  manifest: {
    id: '/',
    name: 'Nubarrio',
    short_name: 'Nubarrio',
    description: 'Compra y vende en las tienditas de tu barrio: punto de venta, pedidos en línea y entregas, con o sin conexión.',
    lang: 'es-MX',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    theme_color: THEME_COLOR,
    background_color: BACKGROUND_COLOR,
    categories: ['shopping', 'business', 'food'],
    icons: [
      { src: 'icons/pwa-64x64.png', sizes: '64x64', type: 'image/png' },
      { src: 'icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icons/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    // Precarga del shell: HTML, JS, CSS, íconos y la fuente (solo subconjuntos latinos).
    globPatterns: ['**/*.{js,css,html,svg,png,ico}', '**/nunito-latin-*.woff2'],
    navigateFallback: '/index.html',
    navigateFallbackDenylist: [/^\/api\//],
    cleanupOutdatedCaches: true,
    runtimeCaching: [
      {
        // Imágenes subidas (logos, productos): casi no cambian.
        urlPattern: ({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/api/public/files/'),
        handler: 'CacheFirst',
        options: {
          cacheName: 'nubarrio-files',
          expiration: { maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
      {
        // Datos públicos (tiendas, catálogo): red primero y caché como respaldo sin conexión.
        urlPattern: ({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/api/public/'),
        handler: 'NetworkFirst',
        options: {
          cacheName: 'nubarrio-public-api',
          networkTimeoutSeconds: 5,
          expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 },
          cacheableResponse: { statuses: [0, 200] },
        },
      },
    ],
  },
  devOptions: {
    enabled: false,
  },
})

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), pwa],
  server: { port: 5173, proxy: apiProxy },
  preview: { port: 4173, proxy: apiProxy },
})
