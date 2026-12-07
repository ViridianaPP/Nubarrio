/// <reference lib="webworker" />
import { CacheableResponsePlugin } from 'workbox-cacheable-response'
import { ExpirationPlugin } from 'workbox-expiration'
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'
import { CacheFirst, NetworkFirst } from 'workbox-strategies'

/**
 * Service worker propio (estrategia injectManifest de vite-plugin-pwa). Conserva lo que hacía el
 * generado: precarga del shell, fallback de navegación (excepto /api/), caché de imágenes y de datos
 * públicos, y actualización bajo demanda ("prompt"). Además recibe las notificaciones Web Push.
 */

// --- Precarga del shell (HTML, JS, CSS, íconos y fuente) ---
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// Toda navegación responde con index.html (la SPA resuelve la ruta), salvo la API.
registerRoute(new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//] }))

// Imágenes subidas (logos, productos): casi no cambian.
registerRoute(
  ({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/api/public/files/'),
  new CacheFirst({
    cacheName: 'nubarrio-files',
    plugins: [
      new ExpirationPlugin({ maxEntries: 300, maxAgeSeconds: 60 * 60 * 24 * 30 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
)

// Datos públicos (tiendas, catálogo): red primero y caché como respaldo sin conexión.
registerRoute(
  ({ url, request }) => request.method === 'GET' && url.pathname.startsWith('/api/public/'),
  new NetworkFirst({
    cacheName: 'nubarrio-public-api',
    networkTimeoutSeconds: 5,
    plugins: [
      new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 7 }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
)

// Flujo "prompt": la nueva versión espera hasta que la usuaria toca "Actualizar".
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting()
})

// --- Web Push ---
const ICON = '/icons/pwa-192x192.png'
const BADGE = '/icons/pwa-64x64.png'

/**
 * La app resuelve el destino según el rol (pedido del cliente o del vendedor, producto, tienda…):
 * el service worker solo abre la ruta de redirección con los datos de la notificación.
 */
function targetUrl(data) {
  const params = new URLSearchParams()
  if (data.notificationId) params.set('id', data.notificationId)
  if (data.type) params.set('tipo', data.type)
  if (data.referenceType) params.set('ref', data.referenceType)
  if (data.referenceId !== null && data.referenceId !== undefined) params.set('refId', data.referenceId)
  return `/notificaciones/abrir?${params}`
}

function readPayload(event) {
  if (!event.data) return {}
  try {
    return event.data.json()
  } catch {
    return { body: event.data.text() }
  }
}

async function broadcast(message) {
  const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
  windows.forEach((client) => client.postMessage(message))
}

self.addEventListener('push', (event) => {
  const data = readPayload(event)
  const title = data.title || 'Nubarrio'
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: data.body || '',
        icon: ICON,
        badge: BADGE,
        lang: 'es-MX',
        // Una notificación por aviso del servidor; si llega dos veces se reemplaza.
        tag: data.notificationId ? `nubarrio-${data.notificationId}` : undefined,
        data: { ...data, url: targetUrl(data) },
      }),
      // Las pestañas abiertas actualizan la campana sin esperar al siguiente sondeo.
      broadcast({ type: 'NOTIFICATION_RECEIVED', payload: data }),
    ]),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = new URL(event.notification.data?.url || '/', self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const sameOrigin = windows.filter((client) => new URL(client.url).origin === self.location.origin)
      const client = sameOrigin.find((item) => item.focused) ?? sameOrigin[0]
      if (client) {
        // Navega dentro de la app abierta (sin recargar) y la enfoca.
        client.postMessage({ type: 'NOTIFICATION_CLICK', url: new URL(url).pathname + new URL(url).search })
        return client.focus()
      }
      return self.clients.openWindow(url)
    })(),
  )
})
