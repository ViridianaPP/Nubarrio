import { http } from '../../../shared/api'

const trimOrNull = (value) => (typeof value === 'string' && value.trim() ? value.trim() : null)
const numberOrNull = (value) => (value === '' || value === null || value === undefined ? null : Number(value))

const toPayload = (values) => ({
  name: values.name.trim(),
  description: trimOrNull(values.description),
  phone: trimOrNull(values.phone),
  address: values.address.trim(),
  latitude: numberOrNull(values.latitude),
  longitude: numberOrNull(values.longitude),
  logoUrl: values.logoUrl || null,
  openingHours: trimOrNull(values.openingHours),
  pickupEnabled: Boolean(values.pickupEnabled),
  deliveryEnabled: Boolean(values.deliveryEnabled),
  deliveryFee: Number(values.deliveryFee || 0),
})

/**
 * GET /api/stores/me -> StoreResponse, o null si el vendedor aún no tiene tienda (404).
 */
export async function getMyStore(_params, { signal } = {}) {
  try {
    const { data } = await http.get('/stores/me', { signal })
    return data
  } catch (error) {
    if (error.status === 404) return null
    throw error
  }
}

/** POST /api/stores/me */
export function createMyStore(values) {
  return http.post('/stores/me', toPayload(values))
}

/** PUT /api/stores/me */
export function updateMyStore(values) {
  return http.put('/stores/me', toPayload(values))
}
