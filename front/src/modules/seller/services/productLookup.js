import { isOnlineNow } from '../../../shared/api'
import { cacheProduct, findCachedByBarcode } from './productCache'
import { findProductByBarcode } from './productService'

export const BARCODE_PATTERN = /^[A-Za-z0-9-]{1,64}$/

/** Valida un código escrito a mano (mismas reglas que el back). */
export function validateBarcode(code) {
  if (!BARCODE_PATTERN.test(code)) {
    return code.length > 64
      ? 'El código no debe exceder 64 caracteres'
      : 'El código solo puede contener letras, números y guiones'
  }
  return null
}

/**
 * Busca un producto de la tienda por código de barras: en el servidor si hay conexión
 * (y actualiza la copia local) o en la copia local si no.
 * @returns {Promise<{ product: object|null, offline: boolean }>}
 */
export async function lookupByBarcode(code) {
  const value = String(code).trim()
  if (isOnlineNow()) {
    try {
      const product = await findProductByBarcode(value)
      if (product) await cacheProduct(product)
      return { product, offline: false }
    } catch (error) {
      if (!error.offline) throw error
    }
  }
  return { product: (await findCachedByBarcode(value)) ?? null, offline: true }
}
