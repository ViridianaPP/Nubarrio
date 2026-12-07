/** Dígitos del teléfono con lada de México para WhatsApp: "777 123 4567" -> "527771234567". */
export function whatsappUrl(phone, text) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  if (digits.length < 10) return null
  const number = digits.length === 10 ? `52${digits}` : digits
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}

export function telUrl(phone) {
  const digits = String(phone ?? '').replace(/[^\d+]/g, '')
  return digits ? `tel:${digits}` : null
}

const hasPoint = (latitude, longitude) => Number.isFinite(latitude) && Number.isFinite(longitude)

/** Ruta en Google Maps hasta el punto de entrega. */
export function directionsUrl(latitude, longitude) {
  return hasPoint(latitude, longitude)
    ? `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`
    : null
}

export { hasPoint }
