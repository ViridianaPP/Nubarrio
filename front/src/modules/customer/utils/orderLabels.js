/**
 * Etiquetas en español y tonos de insignia para los enums de pedidos.
 * Viven en el módulo del cliente mientras se unifican con las utilidades compartidas.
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
})

export const ORDER_STATUS_LABELS = Object.freeze({
  PENDING_CONFIRMATION: 'Pendiente de pago',
  CONFIRMED: 'Confirmado',
  PREPARING: 'En preparación',
  READY_FOR_PICKUP: 'Listo para recoger',
  OUT_FOR_DELIVERY: 'En camino',
  DELIVERED: 'Entregado',
  REJECTED: 'Rechazado',
  CANCELLED: 'Cancelado',
})

export const ORDER_STATUS_TONES = Object.freeze({
  PENDING_CONFIRMATION: 'warning',
  CONFIRMED: 'info',
  PREPARING: 'info',
  READY_FOR_PICKUP: 'brand',
  OUT_FOR_DELIVERY: 'brand',
  DELIVERED: 'success',
  REJECTED: 'danger',
  CANCELLED: 'neutral',
})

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

export const DELIVERY_TYPE_LABELS = Object.freeze({
  PICKUP: 'Recoger en tienda',
  DELIVERY: 'A domicilio',
})

export const PAYMENT_METHOD_LABELS = Object.freeze({
  CASH: 'Efectivo',
  ONLINE: 'Pago en línea',
})

/** Estados en los que el pedido sigue en curso y tiene QR vigente (igual que el back). */
export const QR_ACTIVE_STATUSES = Object.freeze([
  ORDER_STATUS.CONFIRMED,
  ORDER_STATUS.PREPARING,
  ORDER_STATUS.READY_FOR_PICKUP,
  ORDER_STATUS.OUT_FOR_DELIVERY,
])

/** Estados en curso (todavía pueden cambiar). */
export const ACTIVE_STATUSES = Object.freeze([ORDER_STATUS.PENDING_CONFIRMATION, ...QR_ACTIVE_STATUSES])

/** El cliente puede cancelar mientras la tienda no empiece a prepararlo. */
export const CUSTOMER_CANCELLABLE = Object.freeze([ORDER_STATUS.PENDING_CONFIRMATION, ORDER_STATUS.CONFIRMED])

export const ORDER_STATUS_OPTIONS = Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({ value, label }))

export const isActiveStatus = (status) => ACTIVE_STATUSES.includes(status)
export const isQrStatus = (status) => QR_ACTIVE_STATUSES.includes(status)
export const canCustomerCancel = (order) => CUSTOMER_CANCELLABLE.includes(order?.status)
export const needsPayment = (order) =>
  order?.status === ORDER_STATUS.PENDING_CONFIRMATION && order?.paymentMethod === 'ONLINE' && order?.paymentStatus !== 'PAID'
