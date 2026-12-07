const EARTH_RADIUS_KM = 6371

const toRadians = (degrees) => (degrees * Math.PI) / 180

/** Distancia en km entre dos puntos { lat, lng } (fórmula de Haversine). */
export function distanceKm(from, to) {
  if (!from || !to || !Number.isFinite(to.lat) || !Number.isFinite(to.lng)) return null
  const dLat = toRadians(to.lat - from.lat)
  const dLng = toRadians(to.lng - from.lng)
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a))
}

/** 0.35 -> "350 m", 2.456 -> "2.5 km" */
export function formatDistance(km) {
  if (km === null || km === undefined) return ''
  if (km < 1) return `${Math.max(Math.round((km * 1000) / 10) * 10, 10)} m`
  return `${km.toLocaleString('es-MX', { maximumFractionDigits: 1 })} km`
}

/** Pide la ubicación actual. Resuelve { lat, lng } o rechaza con un mensaje en español. */
export function getCurrentPosition({ timeout = 15000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      reject(new Error('Tu navegador no permite obtener la ubicación.'))
      return
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (error) =>
        reject(
          new Error(
            error.code === error.PERMISSION_DENIED
              ? 'No diste permiso para usar tu ubicación. Puedes activarlo en la configuración del navegador.'
              : 'No pudimos obtener tu ubicación. Intenta de nuevo.',
          ),
        ),
      { enableHighAccuracy: true, timeout, maximumAge: 60000 },
    )
  })
}
