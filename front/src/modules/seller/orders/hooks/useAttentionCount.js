import { refreshAttentionCount, useSellerOrdersStore } from '../store/sellerOrdersStore'
import { usePolling } from './usePolling'

const COUNT_INTERVAL_MS = 60000

/** Pedidos por atender. Se consulta barato (una fila) si la bandeja no lo actualizó hace poco. */
export function useAttentionCount() {
  const count = useSellerOrdersStore((state) => state.attentionCount)
  usePolling(
    () => {
      if (Date.now() - useSellerOrdersStore.getState().countedAt > COUNT_INTERVAL_MS / 2) refreshAttentionCount()
    },
    { intervalMs: COUNT_INTERVAL_MS },
  )
  return count
}
