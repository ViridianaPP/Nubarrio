import Dexie from 'dexie'

/**
 * Base local del punto de venta: cuántas veces se ha vendido cada producto en este
 * dispositivo, para ofrecer los "frecuentes" sin conexión. Es personal: se borra al
 * cerrar sesión o si entra otro usuario.
 */
export const posDb = new Dexie('nubarrio-pos')

posDb.version(1).stores({
  frequent: 'productId, count, lastSoldAt',
})

/** Suma las piezas vendidas de cada producto. */
export async function recordFrequent(items) {
  const now = Date.now()
  await posDb.transaction('rw', posDb.frequent, async () => {
    for (const item of items) {
      const current = await posDb.frequent.get(item.productId)
      await posDb.frequent.put({
        productId: item.productId,
        count: (current?.count ?? 0) + item.quantity,
        lastSoldAt: now,
      })
    }
  })
}

export function clearPosData() {
  return posDb.frequent.clear()
}
