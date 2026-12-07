/** Mismo alfabeto que OrderCodeGenerator del back (sin 0, O, 1, I ni L). */
const BACKUP_CODE_PATTERN = /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{8}$/
export const BACKUP_CODE_LENGTH = 8

/** Normaliza como el back: mayúsculas, sin espacios ni guiones. */
export const normalizeBackupCode = (value) => String(value ?? '').replace(/[\s-]/g, '').toUpperCase()

export const isBackupCode = (value) => BACKUP_CODE_PATTERN.test(normalizeBackupCode(value))

/** "ABCD2345" -> "ABCD-2345" para leerlo con facilidad. */
export function formatBackupCode(value) {
  const code = normalizeBackupCode(value)
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

export function validateBackupCode(value) {
  const code = normalizeBackupCode(value)
  if (!code) return 'Escribe el código de respaldo'
  if (code.length !== BACKUP_CODE_LENGTH) return `El código tiene ${BACKUP_CODE_LENGTH} caracteres (llevas ${code.length})`
  if (!BACKUP_CODE_PATTERN.test(code)) return 'El código solo usa letras y números (sin 0, O, 1, I ni L)'
  return null
}

/**
 * Lo leído o escrito en el escáner: un código de 8 caracteres se trata como código de respaldo;
 * cualquier otro texto, como el token del QR.
 */
export function toDeliveryCode(raw) {
  const value = String(raw ?? '').trim()
  return isBackupCode(value) ? { backupCode: normalizeBackupCode(value) } : { qrToken: value }
}

/** Mensaje claro para los errores de validar una entrega. */
export function deliveryErrorInfo(error) {
  if (error?.offline) {
    return {
      title: 'Necesitas internet para validar',
      message: 'La entrega la valida el servidor para que un código no se use dos veces. Conéctate e inténtalo de nuevo.',
    }
  }
  if (error?.status === 404) {
    return {
      title: 'Código no válido',
      message: 'No corresponde a ningún pedido de tu tienda. Revisa que sea el QR o el código del pedido correcto.',
    }
  }
  if (error?.status === 409) {
    const used = /utilizado/i.test(error.message ?? '')
    return {
      title: used ? 'Este código ya se utilizó' : 'El pedido no se puede entregar',
      message: used ? 'El pedido ya se entregó antes con este código. Revisa el historial del pedido.' : error.message,
    }
  }
  return { title: 'No pudimos validar el código', message: error?.message ?? 'Inténtalo de nuevo.' }
}
