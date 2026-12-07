/**
 * Etiquetas en español y tonos de Badge para los enums de pedidos del back
 * (OrderStatus, PaymentStatus, DeliveryType, PaymentMethod). Los comparten las
 * vistas de administrador, vendedor y cliente para que un estado se vea igual en todas.
 */

export const ORDER_STATUS = Object.freeze({
  PENDING_CONFIRMATION: 'PENDING_CONFIRMATION',
  CONFIRMED: 'CONFIRMED',
  PREPARING: 'PREPARING',
  READY_FOR_PICKUP: 'READY_FOR_PICKUP',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  REJECTED: 'REJECTED',
  CANCELLED: 'CANCELLED',
  /** Solo existe en el dispositivo: pedido capturado sin conexión que aún no llega al servidor. */
  PENDING_SYNC: 'PENDING_SYNC',
})

export const ORDER_STATUS_LABELS = Object.freeze({
  PENDING_CONFIRMATION: 'Pendiente de confirmación',
  CONFIRMED: 'Confirmado',
  PREPARING: 'En preparación',
  READY_FOR_PICKUP: 'Listo para recoger',
  OUT_FOR_DELIVERY: 'En camino',
  DELIVERED: 'Entregado',
  REJECTED: 'Rechazado',
  CANCELLED: 'Cancelado',
  PENDING_SYNC: 'Pendiente de sincronización',
})

/** Tonos del componente Badge por estado. */
export const ORDER_STATUS_TONES = Object.freeze({
  PENDING_CONFIRMATION: 'warning',
  CONFIRMED: 'info',
  PREPARING: 'accent',
  READY_FOR_PICKUP: 'brand',
  OUT_FOR_DELIVERY: 'brand',
  DELIVERED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
  PENDING_SYNC: 'warning',
})

/** Estados del servidor, en el orden del flujo (sin PENDING_SYNC). */
export const SERVER_ORDER_STATUSES = Object.freeze([
  ORDER_STATUS.PENDING_CONFIRMATION,
  ORDER_STATUS.CONFIRMED,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY_FOR_PICKUP,
  ORDER_STATUS.OUT_FOR_DELIVERY,
  ORDER_STATUS.DELIVERED,
  ORDER_STATUS.REJECTED,
  ORDER_STATUS.CANCELLED,
])

/** Pedidos que siguen en curso (ni entregados, ni rechazados, ni cancelados). */
export const ACTIVE_ORDER_STATUSES = Object.freeze(SERVER_ORDER_STATUSES.slice(0, 5))

/** Estados en curso con QR vigente para la entrega (igual que el back). */
export const QR_ACTIVE_ORDER_STATUSES = Object.freeze(SERVER_ORDER_STATUSES.slice(1, 5))

/** El cliente puede cancelar mientras la tienda no empiece a prepararlo. */
export const CUSTOMER_CANCELLABLE_STATUSES = Object.freeze([ORDER_STATUS.PENDING_CONFIRMATION, ORDER_STATUS.CONFIRMED])

/** Un pedido en línea queda en PENDING_CONFIRMATION hasta que se paga: para el cliente es "Pendiente de pago". */
export const PENDING_PAYMENT_LABEL = 'Pendiente de pago'

export const ORDER_STATUS_OPTIONS = SERVER_ORDER_STATUSES.map((value) => ({ value, label: ORDER_STATUS_LABELS[value] }))

/** Opciones de filtro para el cliente (sus pedidos sin confirmar siempre esperan el pago en línea). */
export const CUSTOMER_ORDER_STATUS_OPTIONS = SERVER_ORDER_STATUSES.map((value) => ({
  value,
  label: value === ORDER_STATUS.PENDING_CONFIRMATION ? PENDING_PAYMENT_LABEL : ORDER_STATUS_LABELS[value],
}))

export const PAYMENT_STATUS_LABELS = Object.freeze({
  PENDING: 'Pago pendiente',
  PAID: 'Pagado',
  FAILED: 'Pago rechazado',
  REFUNDED: 'Reembolsado',
})

export const PAYMENT_STATUS_TONES = Object.freeze({
  PENDING: 'warning',
  PAID: 'success',
  FAILED: 'danger',
  REFUNDED: 'neutral',
})

export const PAYMENT_METHOD_LABELS = Object.freeze({
  CASH: 'Efectivo',
  ONLINE: 'Pago en línea',
})

export const DELIVERY_TYPE_LABELS = Object.freeze({
  PICKUP: 'Recoger en tienda',
  DELIVERY: 'A domicilio',
})

/**
 * Texto del estado. Con `paymentMethod: 'ONLINE'`, PENDING_CONFIRMATION se muestra como "Pendiente de pago".
 * @param {string} status
 * @param {{ paymentMethod?: string }} [order]
 */
export const orderStatusLabel = (status, order) =>
  status === ORDER_STATUS.PENDING_CONFIRMATION && order?.paymentMethod === 'ONLINE'
    ? PENDING_PAYMENT_LABEL
    : (ORDER_STATUS_LABELS[status] ?? status ?? '—')
export const paymentStatusLabel = (status) => PAYMENT_STATUS_LABELS[status] ?? status ?? '—'
export const paymentMethodLabel = (method) => PAYMENT_METHOD_LABELS[method] ?? method ?? '—'
export const deliveryTypeLabel = (type) => DELIVERY_TYPE_LABELS[type] ?? type ?? '—'

export const isFinalOrderStatus = (status) =>
  status === ORDER_STATUS.DELIVERED || status === ORDER_STATUS.REJECTED || status === ORDER_STATUS.CANCELLED

export const isActiveOrderStatus = (status) => ACTIVE_ORDER_STATUSES.includes(status)
export const isQrStatus = (status) => QR_ACTIVE_ORDER_STATUSES.includes(status)
export const canCustomerCancel = (order) => CUSTOMER_CANCELLABLE_STATUSES.includes(order?.status)
export const needsPayment = (order) =>
  order?.status === ORDER_STATUS.PENDING_CONFIRMATION && order?.paymentMethod === 'ONLINE' && order?.paymentStatus !== 'PAID'
