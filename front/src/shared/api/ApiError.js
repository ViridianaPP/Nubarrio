/**
 * Error normalizado de la API. Toda petición fallida llega a las páginas con esta forma,
 * sin importar si falló la red, el servidor o la validación.
 */
export class ApiError extends Error {
  constructor({ message, status = 0, fieldErrors = {}, offline = false }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
    this.offline = offline
  }

  get hasFieldErrors() {
    return Object.keys(this.fieldErrors).length > 0
  }
}

export const OFFLINE_MESSAGE = 'Estás sin conexión. Esta acción necesita internet; inténtalo cuando vuelvas a estar en línea.'
export const GENERIC_MESSAGE = 'Ocurrió un error inesperado. Intenta de nuevo en un momento.'

const GATEWAY_ERRORS = [502, 503, 504]

/** Convierte cualquier error (axios u otro) en ApiError. */
export function toApiError(error) {
  if (error instanceof ApiError) return error

  if (error?.code === 'ERR_CANCELED') {
    return new ApiError({ message: 'La petición fue cancelada', status: 0 })
  }

  const response = error?.response
  // Sin respuesta, o un proxy que no alcanzó al servidor: se trata como falta de conexión.
  if (!response || GATEWAY_ERRORS.includes(response.status)) {
    return new ApiError({ message: OFFLINE_MESSAGE, status: 0, offline: true })
  }

  const body = response.data ?? {}
  const fieldErrors = isFieldErrorMap(body.data) ? body.data : {}
  return new ApiError({
    message: typeof body.message === 'string' && body.message ? body.message : GENERIC_MESSAGE,
    status: response.status,
    fieldErrors,
  })
}

function isFieldErrorMap(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === 'string')
  )
}
