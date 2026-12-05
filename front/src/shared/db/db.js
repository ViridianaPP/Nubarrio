import Dexie from 'dexie'

/**
 * Base local (IndexedDB) de Nubarrio. Por ahora solo guarda metadatos; los módulos
 * offline (catálogo, ventas pendientes de sincronizar, etc.) agregarán sus tablas
 * en nuevas versiones del esquema.
 */
export const db = new Dexie('nubarrio')

db.version(1).stores({
  meta: '&key',
})

export async function getMeta(key, fallback = null) {
  const row = await db.meta.get(key)
  return row ? row.value : fallback
}

export async function setMeta(key, value) {
  await db.meta.put({ key, value, updatedAt: Date.now() })
}
