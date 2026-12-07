import { create } from 'zustand'
import { newClientId } from '../utils/ids'

export const MAX_QUANTITY = 999

/**
 * Carritos del cliente: uno por tienda, para que pueda armar pedidos en varias tiendas sin perder
 * nada. Este store no depende de IndexedDB; cartPersistence lo hidrata y lo guarda en la base local.
 *
 * carts: { [storeId]: { storeId, store, items: [{ productId, name, price, imageUrl, stock, quantity }],
 *                        checkoutId, updatedAt } }
 */
const EMPTY = { userId: null, hydrated: false, carts: {} }

const storeSnapshot = (store) => ({
  id: store.id,
  name: store.name,
  logoUrl: store.logoUrl ?? null,
  address: store.address ?? '',
  phone: store.phone ?? '',
  pickupEnabled: Boolean(store.pickupEnabled),
  deliveryEnabled: Boolean(store.deliveryEnabled),
  deliveryFee: Number(store.deliveryFee ?? 0),
  latitude: store.latitude ?? null,
  longitude: store.longitude ?? null,
})

const clamp = (quantity, stock) => {
  const max = Number.isFinite(stock) && stock > 0 ? Math.min(stock, MAX_QUANTITY) : MAX_QUANTITY
  return Math.max(0, Math.min(Math.trunc(quantity), max))
}

/** Aplica `updater` al carrito de la tienda; si queda vacío, se elimina. Cambiar el contenido invalida el checkoutId. */
function updateCart(state, storeId, updater) {
  const key = String(storeId)
  const current = state.carts[key]
  if (!current) return state
  const items = updater(current.items).filter((item) => item.quantity > 0)
  const carts = { ...state.carts }
  if (items.length === 0) delete carts[key]
  else carts[key] = { ...current, items, checkoutId: current.attempted ? current.checkoutId : null, updatedAt: Date.now() }
  return { carts }
}

export const useCartStore = create((set, get) => ({
  ...EMPTY,

  load: (userId, carts) => set({ userId, carts, hydrated: true }),
  reset: () => set(EMPTY),

  /** Agrega (o suma) un producto. Actualiza los datos de la tienda y del producto con lo más reciente. */
  addItem: (store, product, quantity = 1) =>
    set((state) => {
      const key = String(store.id)
      const current = state.carts[key] ?? { storeId: store.id, items: [], checkoutId: null }
      const existing = current.items.find((item) => item.productId === product.id)
      const stock = Number.isFinite(product.stock) ? product.stock : existing?.stock
      const nextItem = {
        productId: product.id,
        name: product.name,
        price: Number(product.price),
        imageUrl: product.imageUrl ?? null,
        stock,
        quantity: clamp((existing?.quantity ?? 0) + quantity, stock),
      }
      const items = existing
        ? current.items.map((item) => (item.productId === product.id ? nextItem : item))
        : [...current.items, nextItem]
      return {
        carts: {
          ...state.carts,
          [key]: { ...current, store: storeSnapshot(store), items, checkoutId: null, attempted: false, updatedAt: Date.now() },
        },
      }
    }),

  setQuantity: (storeId, productId, quantity) =>
    set((state) =>
      updateCart(state, storeId, (items) =>
        items.map((item) => (item.productId === productId ? { ...item, quantity: clamp(quantity, item.stock) } : item)),
      ),
    ),

  removeItem: (storeId, productId) =>
    set((state) => updateCart(state, storeId, (items) => items.filter((item) => item.productId !== productId))),

  clearCart: (storeId) =>
    set((state) => {
      const carts = { ...state.carts }
      delete carts[String(storeId)]
      return { carts }
    }),

  /**
   * Ajusta el carrito a lo disponible según el detalle del rechazo (stockIssues). Devuelve cuántos
   * productos se quitaron por completo.
   */
  applyStockIssues: (storeId, issues) => {
    const byProduct = new Map(issues.map((issue) => [issue.productId, issue.available]))
    const before = get().carts[String(storeId)]?.items.length ?? 0
    set((state) => {
      const next = updateCart(state, storeId, (items) =>
        items.map((item) =>
          byProduct.has(item.productId)
            ? { ...item, stock: byProduct.get(item.productId), quantity: Math.min(item.quantity, byProduct.get(item.productId)) }
            : item,
        ),
      )
      const cart = next.carts?.[String(storeId)]
      if (cart) next.carts[String(storeId)] = { ...cart, checkoutId: null, attempted: false }
      return next
    })
    const after = get().carts[String(storeId)]?.items.length ?? 0
    return before - after
  },

  /** Identificador de idempotencia del checkout: se crea al iniciarlo y se reutiliza en los reintentos. */
  ensureCheckoutId: (storeId) => {
    const cart = get().carts[String(storeId)]
    if (!cart) return null
    if (cart.checkoutId) return cart.checkoutId
    const checkoutId = newClientId()
    set((state) => ({ carts: { ...state.carts, [String(storeId)]: { ...cart, checkoutId } } }))
    return checkoutId
  },

  /** Marca que ya se envió el pedido con ese id: si la respuesta no llega, el reintento usa el mismo. */
  markAttempted: (storeId) =>
    set((state) => {
      const cart = state.carts[String(storeId)]
      return cart ? { carts: { ...state.carts, [String(storeId)]: { ...cart, attempted: true } } } : state
    }),

  /** Tras un rechazo definitivo el id ya está usado: el siguiente intento necesita uno nuevo. */
  renewCheckoutId: (storeId) =>
    set((state) => {
      const cart = state.carts[String(storeId)]
      return cart
        ? { carts: { ...state.carts, [String(storeId)]: { ...cart, checkoutId: newClientId(), attempted: false } } }
        : state
    }),
}))

export const selectCartCount = (state) =>
  Object.values(state.carts).reduce((total, cart) => total + cart.items.reduce((sum, item) => sum + item.quantity, 0), 0)

export const selectCart = (storeId) => (state) => state.carts[String(storeId)] ?? null

export const cartSubtotal = (cart) =>
  (cart?.items ?? []).reduce((total, item) => total + Number(item.price) * item.quantity, 0)

export const cartUnits = (cart) => (cart?.items ?? []).reduce((total, item) => total + item.quantity, 0)
