import { Bike, ChefHat, PackageCheck, ScanLine } from 'lucide-react'
import { ORDER_STATUS } from '../../../../shared/utils/orders'

const S = ORDER_STATUS

/**
 * Etapas de la bandeja del vendedor. Cada una agrupa estados del back y define su acción principal.
 * Las transiciones siguen OrderStateMachine del back.
 */
export const STAGES = Object.freeze([
  {
    key: 'por-confirmar',
    label: 'Por confirmar',
    statuses: [S.PENDING_CONFIRMATION],
    emptyTitle: 'Nada por confirmar',
    emptyDescription: 'Aquí aparecen los pedidos con pago en línea mientras el cliente termina de pagar.',
  },
  {
    key: 'por-preparar',
    label: 'Por preparar',
    statuses: [S.CONFIRMED],
    emptyTitle: 'Sin pedidos nuevos',
    emptyDescription: 'Cuando un cliente haga un pedido lo verás aquí. La bandeja se actualiza sola.',
  },
  {
    key: 'preparando',
    label: 'En preparación',
    statuses: [S.PREPARING],
    emptyTitle: 'Nada en preparación',
    emptyDescription: 'Los pedidos que empieces a preparar aparecerán aquí.',
  },
  {
    key: 'listos',
    label: 'Listos / En camino',
    statuses: [S.READY_FOR_PICKUP, S.OUT_FOR_DELIVERY],
    emptyTitle: 'Nada por entregar',
    emptyDescription: 'Aquí verás los pedidos listos para recoger y los que van en camino.',
  },
  {
    key: 'finalizados',
    label: 'Finalizados',
    statuses: [S.DELIVERED, S.REJECTED, S.CANCELLED],
    emptyTitle: 'Sin pedidos finalizados',
    emptyDescription: 'Los pedidos entregados, rechazados o cancelados se guardan aquí.',
  },
])

export const DEFAULT_STAGE = 'por-preparar'
export const FINAL_STAGE = 'finalizados'

/** Estados en curso que se cargan en la bandeja (todas las etapas menos Finalizados). */
export const ACTIVE_STAGE_STATUSES = Object.freeze(STAGES.filter((stage) => stage.key !== FINAL_STAGE).flatMap((stage) => stage.statuses))

export const stageByKey = (key) => STAGES.find((stage) => stage.key === key) ?? null
export const stageOfStatus = (status) => STAGES.find((stage) => stage.statuses.includes(status)) ?? null

/** Pedidos que piden atención del vendedor (insignia del menú e inicio): pagados o en efectivo, sin empezar. */
export const ATTENTION_STATUS = S.CONFIRMED

const REJECTABLE = [S.PENDING_CONFIRMATION, S.CONFIRMED]
const CANCELLABLE = [S.PREPARING, S.READY_FOR_PICKUP, S.OUT_FOR_DELIVERY]
const DELIVERABLE = [S.READY_FOR_PICKUP, S.OUT_FOR_DELIVERY]

export const canReject = (order) => REJECTABLE.includes(order?.status)
export const canCancel = (order) => CANCELLABLE.includes(order?.status)
export const isDeliverable = (order) => DELIVERABLE.includes(order?.status)

/**
 * Acción principal de un pedido según su estado y modalidad:
 * - { kind: 'status', status, label, icon }: cambio de estado directo.
 * - { kind: 'deliver', label, icon }: validar la entrega con el QR o el código de respaldo.
 * - null: el vendedor no puede avanzarlo (p. ej. esperando el pago en línea).
 */
export function primaryAction(order) {
  switch (order?.status) {
    case S.CONFIRMED:
      return { kind: 'status', status: S.PREPARING, label: 'Empezar a preparar', icon: ChefHat }
    case S.PREPARING:
      return order.deliveryType === 'DELIVERY'
        ? { kind: 'status', status: S.OUT_FOR_DELIVERY, label: 'Salió a entrega', icon: Bike }
        : { kind: 'status', status: S.READY_FOR_PICKUP, label: 'Marcar listo', icon: PackageCheck }
    case S.READY_FOR_PICKUP:
    case S.OUT_FOR_DELIVERY:
      return { kind: 'deliver', label: 'Entregar', icon: ScanLine }
    default:
      return null
  }
}

/** Mensaje de éxito tras un cambio de estado. */
export const STATUS_SUCCESS = Object.freeze({
  [S.PREPARING]: 'Pedido en preparación',
  [S.READY_FOR_PICKUP]: 'Pedido listo para recoger',
  [S.OUT_FOR_DELIVERY]: 'Pedido en camino',
  [S.REJECTED]: 'Pedido rechazado',
  [S.CANCELLED]: 'Pedido cancelado',
})

/** Motivos frecuentes para capturar con un toque. */
export const REJECT_REASONS = Object.freeze(['Sin existencias suficientes', 'La tienda está por cerrar', 'Fuera de nuestra zona de entrega'])
export const CANCEL_REASONS = Object.freeze(['El cliente no se presentó', 'No se pudo entregar en el domicilio', 'Un producto se dañó o agotó'])

/** Cuánto cobrar al entregar: solo si es en efectivo y aún no está pagado. */
export const amountToCollect = (order) => (order?.paymentMethod === 'CASH' && order?.paymentStatus !== 'PAID' ? order.total : null)
