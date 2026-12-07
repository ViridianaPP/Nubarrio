const API_URL = import.meta.env.VITE_API_URL || '/api'

/**
 * El back devuelve las imágenes como ruta relativa (`/api/public/files/...`).
 * Si la API vive en otro origen (VITE_API_URL absoluta), se antepone ese origen.
 */
export function fileUrl(url) {
  if (!url) return null
  if (/^(https?:|data:|blob:)/.test(url)) return url
  if (/^https?:/.test(API_URL) && url.startsWith('/')) return new URL(url, API_URL).toString()
  return url
}

/** Enlace a un mapa externo para unas coordenadas. */
export function mapUrl(latitude, longitude) {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) return null
  return `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`
}
