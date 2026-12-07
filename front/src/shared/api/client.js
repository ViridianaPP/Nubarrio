import axios from 'axios'
import { ApiError, OFFLINE_MESSAGE, toApiError } from './ApiError'
import { useNetworkStore } from './networkStatus'

/**
 * Cliente HTTP único de la app.
 * - Agrega el token Bearer de la sesión.
 * - Desenvuelve ApiResponse: las promesas resuelven con { data, message, status }.
 * - Normaliza errores a ApiError { message, status, fieldErrors, offline }.
 * - En 401 de una petición autenticada, avisa para cerrar la sesión.
 */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
})

const authHandlers = {
  getToken: () => null,
  onUnauthorized: () => {},
}

/** Lo llama la capa de app para conectar el cliente con la sesión, sin acoplar shared a un módulo. */
export function configureApiAuth({ getToken, onUnauthorized }) {
  if (getToken) authHandlers.getToken = getToken
  if (onUnauthorized) authHandlers.onUnauthorized = onUnauthorized
}

const SAFE_METHODS = ['get', 'head', 'options']

http.interceptors.request.use((config) => {
  const method = (config.method ?? 'get').toLowerCase()
  // Las lecturas pueden resolverse desde la caché del service worker; las escrituras no.
  if (!SAFE_METHODS.includes(method) && typeof navigator !== 'undefined' && !navigator.onLine) {
    return Promise.reject(new ApiError({ message: OFFLINE_MESSAGE, status: 0, offline: true }))
  }

  const token = authHandlers.getToken()
  if (token && !config.skipAuth) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

http.interceptors.response.use(
  (response) => {
    useNetworkStore.getState().reportNetworkSuccess()
    const body = response.data ?? {}
    return { data: body.data ?? null, message: body.message ?? '', status: body.status ?? response.status }
  },
  (error) => {
    const apiError = toApiError(error)
    const network = useNetworkStore.getState()

    if (apiError.offline) {
      network.reportNetworkFailure()
    } else {
      network.reportNetworkSuccess()
    }

    const sentToken = Boolean(error?.config?.headers?.Authorization)
    if (apiError.status === 401 && sentToken) {
      authHandlers.onUnauthorized(apiError)
    }

    return Promise.reject(apiError)
  },
)
