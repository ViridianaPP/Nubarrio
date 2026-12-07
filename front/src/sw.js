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

// --- Rutas según dónde se publique la app ("/" en local, "/nubarrio/" en la EC2) ---
// El scope del service worker es la base de la app; la API es VITE_API_URL (p. ej. /nubarrio/api).
const SCOPE = self.registration.scope
const API = new URL(`${(import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')}/`, SCOPE)
const API_PATH = API.pathname
const FILES_PATH = `${API_PATH}public/files/`
const PUBLIC_API_PATH = `${API_PATH}public/`

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const isApi = (url, path) => url.origin === API.origin && url.pathname.startsWith(path)

/** Ruta de la app ("/notificaciones/abrir?...") -> URL absoluta dentro del scope. */
const appUrl = (route) => new URL(String(route).replace(/^\/+/, ''), SCOPE).href

// --- Precarga del shell (HTML, JS, CSS, íconos y fuente) ---
precacheAndRoute(self.__WB_MANIFEST)
cleanupOutdatedCaches()

// Toda navegación responde con index.html (la SPA resuelve la ruta), salvo la API.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL(appUrl('index.html')), {
    denylist: [new RegExp(`^${escapeRegExp(API_PATH)}`)],
  }),
)

// Imágenes subidas (logos, productos): casi no cambian.
registerRoute(
  ({ url, request }) => request.method === 'GET' && isApi(url, FILES_PATH),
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
  ({ url, request }) => request.method === 'GET' && isApi(url, PUBLIC_API_PATH),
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
const ICON = appUrl('icons/pwa-192x192.png')
const BADGE = appUrl('icons/pwa-64x64.png')

/**
 * La app resuelve el destino según el rol (pedido del cliente o del vendedor, producto, tienda…):
 * el service worker solo abre la ruta de redirección con los datos de la notificación.
 * Devuelve la ruta del router (sin la base); appUrl() la convierte en URL dentro del scope.
 */
function targetRoute(data) {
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
  const route = targetRoute(data)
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
        data: { ...data, route, url: appUrl(route) },
      }),
      // Las pestañas abiertas actualizan la campana sin esperar al siguiente sondeo.
      broadcast({ type: 'NOTIFICATION_RECEIVED', payload: data }),
    ]),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  // `route` es la ruta del router; las notificaciones de versiones anteriores solo traen `url`
  // con la ruta sin base ("/notificaciones/abrir?...").
  const data = event.notification.data ?? {}
  const route = data.route ?? (typeof data.url === 'string' && data.url.startsWith('/') ? data.url : '/')
  const url = appUrl(route)
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      // Solo ventanas de esta app: en el mismo dominio viven otros proyectos (/otro-proyecto/...).
      const appWindows = windows.filter((client) => client.url.startsWith(SCOPE))
      const client = appWindows.find((item) => item.focused) ?? appWindows[0]
      if (client) {
        // Navega dentro de la app abierta (sin recargar) y la enfoca; el router agrega la base.
        client.postMessage({ type: 'NOTIFICATION_CLICK', url: route })
        return client.focus()
      }
      return self.clients.openWindow(url)
    })(),
  )
})
