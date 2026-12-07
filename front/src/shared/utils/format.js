const LOCALE = 'es-MX'

const currencyFormatter = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: 'MXN' })
const dateFormatter = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
const dateTimeFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const numberFormatter = new Intl.NumberFormat(LOCALE)

/** 12345 -> "12,345" */
export function formatNumber(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? numberFormatter.format(amount) : '—'
}

/** 1234.5 -> "$1,234.50" */
export function formatCurrency(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? currencyFormatter.format(amount) : '—'
}

const HAS_ZONE = /([zZ]|[+-]\d{2}:?\d{2})$/

/**
 * El back trabaja en UTC y serializa LocalDateTime sin zona ("2026-05-10T14:30:00" o con
 * fracción "2026-05-10T14:30:00.123456"): se interpreta como UTC para mostrar la hora local.
 * Una fecha sola ("2026-05-10") se deja como día del calendario local.
 */
export function parseDate(value) {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'number') return parseDate(new Date(value))
  const text = String(value).trim()
  let date
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    const [year, month, day] = text.split('-').map(Number)
    date = new Date(year, month - 1, day)
  } else {
    // JS solo garantiza milisegundos: se recortan los microsegundos.
    const normalized = text.replace(' ', 'T').replace(/(\.\d{3})\d+/, '$1')
    date = new Date(HAS_ZONE.test(normalized) ? normalized : `${normalized}Z`)
  }
  return Number.isNaN(date.getTime()) ? null : date
}

/** Date (u otra fecha) -> "YYYY-MM-DDTHH:mm:ss" en UTC, como espera el back en filtros y campos LocalDateTime. */
export function toServerDateTime(value) {
  const date = parseDate(value)
  return date ? date.toISOString().slice(0, 19) : null
}

const relativeFormatter = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' })
const RELATIVE_UNITS = [
  ['day', 86400],
  ['hour', 3600],
  ['minute', 60],
]

/** Fecha -> "justo ahora", "hace 5 minutos", "ayer"; después de una semana, la fecha corta. */
export function formatRelative(value, now = Date.now()) {
  const date = parseDate(value)
  if (!date) return '—'
  const seconds = Math.round((date.getTime() - now) / 1000)
  if (Math.abs(seconds) < 45) return 'justo ahora'
  if (Math.abs(seconds) >= 7 * 86400) return dateFormatter.format(date)
  for (const [unit, size] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= size || unit === 'minute') return relativeFormatter.format(Math.round(seconds / size), unit)
  }
  return 'justo ahora'
}

export function formatDate(value) {
  const date = parseDate(value)
  return date ? dateFormatter.format(date) : '—'
}

export function formatDateTime(value) {
  const date = parseDate(value)
  return date ? dateTimeFormatter.format(date) : '—'
}

/** "Ana", "López Pérez" -> "AL" */
export function initials(name = '', lastName = '') {
  return `${name.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase() || '?'
}

export function fullName(user) {
  return [user?.name, user?.lastName].filter(Boolean).join(' ')
}

/** "7771234567" -> "777 123 4567" */
export function formatPhone(phone) {
  if (!phone) return '—'
  const digits = String(phone).replace(/\D/g, '')
  return digits.length === 10 ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}` : phone
}
