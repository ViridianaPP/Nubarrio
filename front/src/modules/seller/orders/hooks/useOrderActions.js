import { useCallback, useState } from 'react'
import { notifyError, notifySuccess } from '../../../../shared/utils/notify'
import { updateOrderStatus } from '../services/storeOrderService'
import { refreshInbox } from '../store/sellerOrdersStore'
import { markSeen } from '../utils/seen'
import { STATUS_SUCCESS } from '../utils/stages'

/**
 * Cambia el estado de un pedido y refresca la bandeja. `pendingId` indica qué pedido está en curso
 * para mostrar el botón cargando. `changeStatus` devuelve el pedido actualizado o null si falló.
 */
export function useOrderActions({ onChanged } = {}) {
  const [pending, setPending] = useState(null)

  const changeStatus = useCallback(
    async (order, status, reason) => {
      setPending({ id: order.id, status })
      try {
        const { data } = await updateOrderStatus(order.id, status, reason?.trim() || undefined)
        markSeen(order.id)
        notifySuccess(`${STATUS_SUCCESS[status] ?? 'Pedido actualizado'} · #${order.id}`)
        refreshInbox()
        onChanged?.(data)
        return data
      } catch (error) {
        notifyError(error, 'No fue posible actualizar el pedido')
        // Otro dispositivo pudo haberlo cambiado antes: se recarga para mostrar su estado real.
        if (error?.status === 409) {
          refreshInbox()
          onChanged?.(null)
        }
        return null
      } finally {
        setPending(null)
      }
    },
    [onChanged],
  )

  return { changeStatus, pending }
}
