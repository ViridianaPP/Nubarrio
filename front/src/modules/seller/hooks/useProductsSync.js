import { useCallback, useState } from 'react'
import { META } from '../db'
import { syncProducts } from '../services/productCache'
import { useLiveQuery } from '../../../shared/hooks/useLiveQuery'
import { sellerDb } from '../db'
import { notifyError } from '../../../shared/utils/notify'

/**
 * Estado de la copia local de productos: cuándo se sincronizó por última vez y una
 * función para refrescarla a mano.
 */
export function useProductsSync() {
  const syncedAt = useLiveQuery(async () => (await sellerDb.meta.get(META.PRODUCTS_SYNCED_AT))?.value ?? null, [])
  const [syncing, setSyncing] = useState(false)

  const refresh = useCallback(async ({ silent = false } = {}) => {
    setSyncing(true)
    try {
      await syncProducts()
      return true
    } catch (error) {
      if (!silent) notifyError(error, 'No pudimos actualizar los productos')
      return false
    } finally {
      setSyncing(false)
    }
  }, [])

  return { syncedAt, syncing, refresh }
}
