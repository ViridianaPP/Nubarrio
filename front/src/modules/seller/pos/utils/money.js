/** Operaciones de dinero en centavos enteros para evitar errores de punto flotante. */
export const toCents = (value) => Math.round(Number(value || 0) * 100)
export const fromCents = (cents) => Math.round(cents) / 100

/** Subtotal de una línea en centavos. */
export const lineCents = ({ price, quantity }) => toCents(price) * quantity

/** Billetes para cobrar rápido. */
export const QUICK_BILLS = [20, 50, 100, 200, 500]

/** Interpreta lo que escribe el vendedor ("1,250.5", "$100") como número; NaN si no es válido. */
export function parseAmount(text) {
  const clean = String(text ?? '').replace(/[$,\s]/g, '')
  if (!clean) return NaN
  if (!/^\d+(\.\d{0,2})?$/.test(clean)) return NaN
  return Number(clean)
}
