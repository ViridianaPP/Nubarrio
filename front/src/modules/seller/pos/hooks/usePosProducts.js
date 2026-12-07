import { useMemo } from 'react'
import { useLiveQuery } from '../../../../shared/hooks/useLiveQuery'
import { OUTBOX_STATUS, useOutbox } from '../../../../shared/sync'
import { sellerDb } from '../../db'
import { MOVEMENT_OPERATION, projectStock } from '../../sync/inventoryMovements'
import { SALE_OPERATION } from '../sync/sales'

const EMPTY = []
const TYPES = [SALE_OPERATION, MOVEMENT_OPERATION]

/**
 * Productos activos de la copia local con su stock proyectado: el de la caché menos las
 * ventas aún no sincronizadas y con los movimientos de inventario pendientes aplicados.
 * Así, sin conexión, el stock baja con cada venta registrada en el dispositivo.
 * @returns {{ products: object[]|undefined, byId: Map, stockOf: (product) => number, pendingSales: object[] }}
 */
export function usePosProducts(userId) {
  const rows = useLiveQuery(
    async () =>
      (await sellerDb.products.toArray())
        .filter((product) => product.active)
        .sort((a, b) => a.name.localeCompare(b.name, 'es-MX')),
    [],
  )
  const { pending } = useOutbox({ userId, types: TYPES })

  return useMemo(() => {
    const sold = new Map()
    const movements = []
    pending.forEach((entry) => {
      if (entry.type === MOVEMENT_OPERATION) movements.push(entry)
      else if (entry.status !== OUTBOX_STATUS.SYNCED) {
        entry.payload.items.forEach((item) => sold.set(item.productId, (sold.get(item.productId) ?? 0) + item.quantity))
      }
    })
    const stockOf = (product) => (product ? projectStock(product, movements) - (sold.get(product.id) ?? 0) : 0)
    const list = rows ?? EMPTY
    return {
      products: rows,
      byId: new Map(list.map((product) => [product.id, product])),
      stockOf,
      pendingSales: pending.filter((entry) => entry.type === SALE_OPERATION),
    }
  }, [rows, pending])
}
