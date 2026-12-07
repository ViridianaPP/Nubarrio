/** Utilidades del formulario de tarjeta. Ningún dato de tarjeta se guarda en el dispositivo. */

export const onlyDigits = (value) => String(value ?? '').replace(/\D/g, '')

/** "4242424242424242" -> "4242 4242 4242 4242" */
export const formatCardNumber = (value) =>
  onlyDigits(value)
    .slice(0, 19)
    .replace(/(\d{4})(?=\d)/g, '$1 ')

/** "1228" -> "12/28" */
export function formatExpiry(value) {
  const digits = onlyDigits(value).slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

export function luhnValid(number) {
  const digits = onlyDigits(number)
  let sum = 0
  for (let index = 0; index < digits.length; index += 1) {
    let digit = Number(digits[digits.length - 1 - index])
    if (index % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return digits.length > 0 && sum % 10 === 0
}

export function parseExpiry(value) {
  const [month, year] = String(value ?? '').split('/')
  return { expMonth: Number(month), expYear: 2000 + Number(year) }
}

export function validateCard({ cardNumber, holderName, expiry, cvv }, now = new Date()) {
  const errors = {}
  const digits = onlyDigits(cardNumber)
  if (!digits) errors.cardNumber = 'Escribe el número de la tarjeta'
  else if (digits.length < 13 || digits.length > 19 || !luhnValid(digits)) errors.cardNumber = 'El número de tarjeta no es válido'

  if (!holderName.trim()) errors.holderName = 'Escribe el nombre como aparece en la tarjeta'
  else if (holderName.trim().length > 100) errors.holderName = 'El nombre no debe exceder 100 caracteres'

  if (!/^\d{2}\/\d{2}$/.test(expiry)) errors.expiry = 'Usa el formato MM/AA'
  else {
    const { expMonth, expYear } = parseExpiry(expiry)
    const currentMonth = now.getFullYear() * 12 + now.getMonth() + 1
    if (expMonth < 1 || expMonth > 12) errors.expiry = 'El mes debe estar entre 01 y 12'
    else if (expYear * 12 + expMonth < currentMonth) errors.expiry = 'La tarjeta está vencida'
  }

  if (!/^\d{3,4}$/.test(cvv)) errors.cvv = 'El CVV tiene 3 o 4 dígitos'
  return errors
}

export const TEST_CARDS = Object.freeze([
  { number: '4242 4242 4242 4242', result: 'Pago aprobado', tone: 'success' },
  { number: '4000 0000 0000 0002', result: 'Pago rechazado', tone: 'danger' },
])
