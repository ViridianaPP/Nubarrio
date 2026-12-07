import { formatDateTime } from '../../../../shared/utils/format'
import { formatRelative, fromServerDate } from '../../utils/dates'

/** Fecha del back (UTC sin zona) -> "6 dic 2026, 10:30". */
export const formatOrderDateTime = (value) => formatDateTime(fromServerDate(value))

/** Fecha del back -> "hace 5 minutos". */
export const formatOrderRelative = (value, now) => formatRelative(fromServerDate(value)?.getTime(), now)

/** Hora corta "10:30 a.m." */
const timeFormatter = new Intl.DateTimeFormat('es-MX', { hour: 'numeric', minute: '2-digit' })
export const formatOrderTime = (value) => {
  const date = fromServerDate(value)
  return date ? timeFormatter.format(date) : '—'
}

export { fromServerDate }
