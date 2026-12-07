import { createContext, useContext } from 'react'

/**
 * Contexto del vendedor que provee SellerLayout:
 * - store: tienda (undefined mientras carga, null si aún no tiene).
 * - error: error al cargarla sin copia local.
 * - fromCache: la tienda mostrada viene de la copia local (sin conexión).
 * - suspended / canWrite: la tienda está suspendida y no se permiten cambios.
 * - setStore(store), reload().
 * - userId.
 */
export const SellerContext = createContext(null)

export function useSeller() {
  const context = useContext(SellerContext)
  if (!context) throw new Error('useSeller debe usarse dentro de SellerLayout')
  return context
}
