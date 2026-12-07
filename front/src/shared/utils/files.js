// Sin "/" final: "/api", "/nubarrio/api" o una URL absoluta si la API vive en otro origen.
const API_URL = (import.meta.env.VITE_API_URL || '/api').replace(/\/+$/, '')
const API_PREFIX = /^\/api(?=\/|$)/

/**
 * Convierte la url de un archivo que guarda el back en una que el navegador pueda cargar.
 * El back devuelve rutas relativas a su raíz (`/api/public/files/...`); el prefijo `/api` se
 * cambia por VITE_API_URL para que funcione bajo una subruta (`/nubarrio/api/...`) o en otro
 * origen. Las URLs absolutas, `blob:` y `data:` se regresan tal cual.
 */
export function fileUrl(url) {
  if (!url) return null
  if (/^(https?:|data:|blob:)/.test(url)) return url
  if (API_PREFIX.test(url)) return url.replace(API_PREFIX, () => API_URL)
  if (/^https?:/.test(API_URL) && url.startsWith('/')) return new URL(url, API_URL).toString()
  return url
}

/** Enlace a un mapa externo para unas coordenadas. */
export function mapUrl(latitude, longitude) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) return null
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}
