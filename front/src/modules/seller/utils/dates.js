/**
 * El back trabaja en UTC y envía LocalDateTime sin zona ("2026-12-06T18:30:00.123456").
 * Aquí se interpreta como UTC para mostrar la hora local correcta.
 */
export function fromServerDate(value) {
  if (!value) return null
  if (value instanceof Date) return value
  const text = String(value)
  const hasZone = /([zZ]|[+-]\d{2}:?\d{2})$/.test(text)
  // JS solo garantiza milisegundos: se recortan microsegundos.
  const normalized = text.replace(/(\.\d{3})\d+/, '$1')
  const date = new Date(hasZone ? normalized : `${normalized}Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

/** Date local -> "YYYY-MM-DDTHH:mm:ss" en UTC, como lo espera el back en filtros de fecha. */
export function toServerDateTime(date) {
  return date ? date.toISOString().slice(0, 19) : null
}

/** "2026-12-06" (fecha local del input) -> inicio o fin de ese día en hora local. */
export function localDayBoundary(day, end = false) {
  if (!day) return null
  const [year, month, date] = day.split('-').map(Number)
  return end ? new Date(year, month - 1, date, 23, 59, 59) : new Date(year, month - 1, date, 0, 0, 0)
}

const relativeFormatter = new Intl.RelativeTimeFormat('es-MX', { numeric: 'auto' })
const UNITS = [
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
]

/** epoch ms -> "hace 5 minutos", "ayer", "justo ahora". */
export function formatRelative(timestamp, now = Date.now()) {
  if (!timestamp) return 'nunca'
  const seconds = Math.round((timestamp - now) / 1000)
  if (Math.abs(seconds) < 45) return 'justo ahora'
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size || unit === 'minute') {
      return relativeFormatter.format(Math.round(seconds / size), unit)
    }
  }
  return 'justo ahora'
}
