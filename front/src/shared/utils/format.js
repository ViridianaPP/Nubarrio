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

/** El back envía LocalDateTime sin zona ("2026-05-10T14:30:00"); se interpreta como hora local. */
export function parseDate(value) {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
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
