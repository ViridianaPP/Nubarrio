import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { OUTBOX_STATUS, OutboxStatus, configureSync, onSyncComplete, useSyncEngine } from '../../../shared/sync'
import { selectUser, useSessionStore } from '../../auth'
import { ORDER_OPERATION } from '../sync/orderSync'

const CUSTOMER_OPERATIONS = [ORDER_OPERATION]

// La outbox solo envía operaciones del usuario con sesión.
configureSync({ getUserId: () => useSessionStore.getState().user?.id ?? null })

/** Aviso (toast) del resultado de cada pedido hecho sin conexión al sincronizarse. */
function announceOrderResults(entries, navigate) {
  entries
    .filter((entry) => entry.type === ORDER_OPERATION)
    .forEach((entry) => {
      const store = entry.meta?.storeName ?? 'la tienda'
      const order = entry.result?.order
      if (entry.status === OUTBOX_STATUS.SYNCED) {
        const pendingPayment = entry.result?.result === 'PENDING_PAYMENT'
        toast.success(pendingPayment ? 'Pedido enviado' : `Pedido confirmado en ${store}`, {
          id: `order-sync-${entry.id}`,
          description: pendingPayment
            ? 'Completa el pago en línea para confirmarlo.'
            : `Tu pedido hecho sin conexión ya llegó a la tienda${order?.id ? ` (#${order.id})` : ''}.`,
          action: order?.id ? { label: 'Ver pedido', onClick: () => navigate(`/cliente/pedidos/${order.id}`) } : undefined,
        })
      } else if (entry.status === OUTBOX_STATUS.REJECTED) {
        toast.error(`No se pudo confirmar tu pedido en ${store}`, {
          id: `order-sync-${entry.id}`,
          description: entry.lastError,
          duration: 10000,
          action: { label: 'Revisar', onClick: () => navigate('/cliente/pedidos') },
        })
      }
    })
}

/**
 * Marco de las pantallas del cliente: mantiene activo el envío de pedidos hechos sin conexión
 * y muestra cuántos faltan por sincronizar.
 */
export default function CustomerLayout() {
  const userId = useSessionStore(selectUser)?.id ?? null
  const navigate = useNavigate()
  useSyncEngine(Boolean(userId))
  useEffect(() => onSyncComplete(({ entries }) => announceOrderResults(entries, navigate)), [navigate])

  return (
    <>
      <OutboxStatus userId={userId} types={CUSTOMER_OPERATIONS} className="mb-5" />
      <Outlet />
    </>
  )
}
