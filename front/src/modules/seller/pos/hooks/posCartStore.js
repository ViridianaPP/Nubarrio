import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { selectUser, useSessionStore } from '../../../auth'

export const MAX_LINE_QUANTITY = 10000
export const MAX_CART_LINES = 100

const clamp = (value) => Math.min(Math.max(Math.trunc(Number(value) || 0), 0), MAX_LINE_QUANTITY)

/** Copia de los datos del producto que necesita la venta (por si cambia o desaparece de la caché). */
const snapshot = (product) => ({
  productId: product.id,
  name: product.name,
  barcode: product.barcode ?? null,
  price: Number(product.price),
  imageUrl: product.imageUrl ?? null,
})

/**
 * Carrito del mostrador. Se guarda en sessionStorage para no perderlo si se recarga la
 * pestaña (incluso sin conexión). El último producto agregado queda primero.
 */
export const usePosCart = create(
  persist(
    (set, get) => ({
      ownerId: null,
      lines: [],
      lastAddedId: null,

      /** Agrega `quantity` piezas (o suma si ya estaba). Devuelve false si el carrito está lleno. */
      add: (product, quantity = 1) => {
        const { lines } = get()
        const existing = lines.find((line) => line.productId === product.id)
        if (!existing && lines.length >= MAX_CART_LINES) return false
        const next = existing
          ? [{ ...existing, ...snapshot(product), quantity: clamp(existing.quantity + quantity) }, ...lines.filter((line) => line !== existing)]
          : [{ ...snapshot(product), quantity: clamp(quantity) || 1 }, ...lines]
        set({ lines: next, lastAddedId: product.id })
        return true
      },
      setQuantity: (productId, quantity) => {
        const value = clamp(quantity)
        set(({ lines }) => ({
          lines: value > 0 ? lines.map((line) => (line.productId === productId ? { ...line, quantity: value } : line)) : lines.filter((line) => line.productId !== productId),
        }))
      },
      increment: (productId, delta) => {
        const line = get().lines.find((item) => item.productId === productId)
        if (line) get().setQuantity(productId, line.quantity + delta)
      },
      remove: (productId) => set(({ lines }) => ({ lines: lines.filter((line) => line.productId !== productId) })),
      clear: () => set({ lines: [], lastAddedId: null }),
      /** El carrito guardado es de otro usuario: se vacía. */
      ensureOwner: (userId) => {
        if (get().ownerId !== userId) set({ ownerId: userId, lines: [], lastAddedId: null })
      },
    }),
    {
      name: 'nubarrio-pos-cart',
      storage: createJSONStorage(() => sessionStorage),
      partialize: ({ ownerId, lines }) => ({ ownerId, lines }),
    },
  ),
)

// Al cerrar sesión se vacía el carrito del mostrador.
useSessionStore.subscribe((state, previous) => {
  if (selectUser(previous) && !selectUser(state)) usePosCart.getState().clear()
})
