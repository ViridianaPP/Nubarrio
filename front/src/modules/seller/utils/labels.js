/** Tipos de movimiento de inventario con su etiqueta y tono. */
export const MOVEMENT_TYPES = Object.freeze({
  ENTRY: { label: 'Entrada', tone: 'success' },
  EXIT: { label: 'Salida', tone: 'danger' },
  ADJUSTMENT: { label: 'Ajuste por conteo', tone: 'info' },
  SALE: { label: 'Venta', tone: 'brand' },
  SALE_CANCELLED: { label: 'Venta cancelada', tone: 'neutral' },
  ORDER_RESERVE: { label: 'Apartado por pedido', tone: 'accent' },
  ORDER_RELEASE: { label: 'Liberado de pedido', tone: 'neutral' },
})

export const MOVEMENT_TYPE_OPTIONS = Object.entries(MOVEMENT_TYPES).map(([value, { label }]) => ({ value, label }))

/** Movimientos que el vendedor registra a mano. */
export const MANUAL_MOVEMENTS = Object.freeze([
  { value: 'ENTRY', label: 'Entrada', description: 'Llegó mercancía (compra o surtido).' },
  { value: 'EXIT', label: 'Salida', description: 'Merma, caducidad, consumo o devolución.' },
  { value: 'ADJUSTMENT', label: 'Ajuste', description: 'Contaste el anaquel: escribe cuántas hay en total.' },
])

export function movementTypeLabel(type) {
  return MOVEMENT_TYPES[type]?.label ?? type
}

/** Descripción corta de un movimiento manual (para la outbox y los avisos). */
export function describeMovement({ type, quantity }, productName) {
  const name = productName ? ` · ${productName}` : ''
  if (type === 'ADJUSTMENT') return `Ajuste a ${quantity} piezas${name}`
  return `${movementTypeLabel(type)} de ${quantity} ${quantity === 1 ? 'pieza' : 'piezas'}${name}`
}
