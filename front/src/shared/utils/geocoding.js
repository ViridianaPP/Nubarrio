/**
 * Geocodificación inversa (coordenadas → dirección) con Nominatim de OpenStreetMap.
 *
 * Se llama con `fetch` directo, no con el cliente de la API: es otro dominio y no
 * debe llevar el token. Respeta la política de uso de Nominatim
 * (https://operations.osmfoundation.org/policies/nominatim/): máximo una petición
 * por segundo, resultados en caché y atribución «© OpenStreetMap» en la interfaz.
 */

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/reverse'
const MIN_INTERVAL_MS = 1100
const TIMEOUT_MS = 8000
const CACHE_LIMIT = 100
const MAX_LENGTH = 255

const cache = new Map()
let nextSlot = 0

const cacheKey = (lat, lng) => `${lat.toFixed(5)},${lng.toFixed(5)}`

/** Espera `ms` o hasta que se cancele la señal. */
function wait(ms, signal) {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

/** Reserva el siguiente turno libre para no pasar de 1 petición por segundo entre todas las pantallas. */
function reserveSlot() {
  const now = Date.now()
  const slot = Math.max(now, nextSlot)
  nextSlot = slot + MIN_INTERVAL_MS
  return slot - now
}

const clean = (value) => (typeof value === 'string' ? value.trim() : '')

const NEIGHBORHOOD_PREFIX = /^(col\.?|colonia|barrio|fracc\.?|fraccionamiento|unidad|u\.\s?h\.|residencial|pueblo|ampliación|conjunto|privada|ejido)\b/i

/**
 * Arma una dirección legible en formato mexicano:
 * «Calle Número, Col. Colonia, Municipio, Estado, C.P. 00000». Omite las partes vacías
 * o repetidas y usa `display_name` si no hay suficientes datos.
 */
export function formatMexicanAddress(result) {
  const address = result?.address ?? {}
  const street = clean(
    address.road || address.pedestrian || address.footway || address.path || address.residential || address.square,
  )
  const number = clean(address.house_number)
  const neighborhood = clean(
    address.neighbourhood || address.suburb || address.quarter || address.city_block || address.hamlet,
  )
  const locality = clean(address.city || address.town || address.village || address.municipality)
  // En la CDMX la alcaldía viene en `borough` o `city_district`; en otros estados el municipio puede venir en `county`.
  const district = clean(address.borough || address.city_district || address.county)
  const state = clean(address.state)
  const postcode = clean(address.postcode)

  const parts = []
  const seen = new Set()
  const add = (value, label = value) => {
    const key = value.toLocaleLowerCase('es-MX')
    if (!value || seen.has(key)) return
    seen.add(key)
    parts.push(label)
  }

  if (street) add(number ? `${street} ${number}` : street)
  if (neighborhood) add(neighborhood, NEIGHBORHOOD_PREFIX.test(neighborhood) ? neighborhood : `Col. ${neighborhood}`)
  // Localidad y luego municipio; en la CDMX la ciudad es igual al estado y basta con la alcaldía.
  if (locality.toLocaleLowerCase('es-MX') !== state.toLocaleLowerCase('es-MX')) add(locality)
  add(district)
  add(state)

  const enough = parts.length >= 2 && (street || neighborhood)
  let text = enough ? parts.join(', ') : clean(result?.display_name)
  if (enough && postcode) text += `, C.P. ${postcode}`
  return text.length > MAX_LENGTH ? text.slice(0, MAX_LENGTH).replace(/,?\s*\S*$/, '') : text
}

/**
 * Busca la dirección de unas coordenadas. Resuelve el texto de la dirección o `null`
 * si no hay conexión, no se encontró, tardó más de 8 s o falló: nunca lanza errores,
 * salvo un `AbortError` cuando quien llama cancela con `signal`.
 */
export async function reverseGeocode(lat, lng, { signal } = {}) {
  const latitude = Number(lat)
  const longitude = Number(lng)
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null

  const key = cacheKey(latitude, longitude)
  if (cache.has(key)) return cache.get(key)
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null

  await wait(reserveSlot(), signal)

  const controller = new AbortController()
  const abort = () => controller.abort(signal.reason)
  signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const [roundedLat, roundedLng] = key.split(',')
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: roundedLat,
      lon: roundedLng,
      zoom: '18',
      addressdetails: '1',
      'accept-language': 'es',
    })
    const response = await fetch(`${NOMINATIM_URL}?${params}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      credentials: 'omit',
      referrerPolicy: 'strict-origin-when-cross-origin',
    })
    if (!response.ok) return null
    const result = await response.json()
    if (!result || result.error) return null
    const text = formatMexicanAddress(result) || null
    if (text) {
      if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value)
      cache.set(key, text)
    }
    return text
  } catch (error) {
    if (signal?.aborted) throw error
    return null
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}
