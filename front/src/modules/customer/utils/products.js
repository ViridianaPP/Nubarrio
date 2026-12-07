export const LOW_STOCK = 5

/** Un producto está agotado si el back lo marca no disponible o ya no tiene existencias. */
export function isSoldOut(product) {
  return !product.available || product.stock <= 0
}
