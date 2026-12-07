import {
  Ban,
  Bell,
  Bike,
  ChefHat,
  CircleCheck,
  CircleCheckBig,
  CircleX,
  CreditCard,
  PackageCheck,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  Store,
  TriangleAlert,
} from 'lucide-react'
import { ROLES } from '../../../shared/utils/roles'

/** Ícono y colores (fondo del ícono) por tipo de notificación del back (NotificationType). */
const TONE_CLASSES = {
  brand: 'bg-brand-50 text-brand-700',
  accent: 'bg-accent-50 text-accent-800',
  success: 'bg-emerald-50 text-emerald-700',
  danger: 'bg-red-50 text-red-700',
  warning: 'bg-amber-50 text-amber-800',
  info: 'bg-sky-50 text-sky-700',
  neutral: 'bg-stone-100 text-stone-600',
}

const TYPE_META = {
  NEW_ORDER: { icon: ShoppingBag, tone: 'accent' },
  ORDER_RECEIVED: { icon: ReceiptText, tone: 'info' },
  ORDER_CONFIRMED: { icon: CircleCheck, tone: 'success' },
  ORDER_REJECTED: { icon: CircleX, tone: 'danger' },
  ORDER_PREPARING: { icon: ChefHat, tone: 'accent' },
  ORDER_READY: { icon: PackageCheck, tone: 'brand' },
  ORDER_OUT_FOR_DELIVERY: { icon: Bike, tone: 'brand' },
  ORDER_DELIVERED: { icon: CircleCheckBig, tone: 'success' },
  ORDER_CANCELLED: { icon: Ban, tone: 'neutral' },
  PAYMENT_APPROVED: { icon: CreditCard, tone: 'success' },
  PAYMENT_FAILED: { icon: CreditCard, tone: 'danger' },
  LOW_STOCK: { icon: TriangleAlert, tone: 'warning' },
  SYNC_CONFLICT: { icon: RefreshCw, tone: 'warning' },
  STORE_STATUS_CHANGED: { icon: Store, tone: 'info' },
}

export function notificationVisual(type) {
  const meta = TYPE_META[type] ?? { icon: Bell, tone: 'neutral' }
  return { Icon: meta.icon, className: TONE_CLASSES[meta.tone] }
}

/**
 * Ruta del recurso al que lleva la notificación según el rol y `referenceType`.
 * Devuelve null si no tiene a dónde llevar (solo se marca como leída).
 * @param {string} role
 * @param {{ referenceType?: string, referenceId?: number|string }} notification
 */
export function notificationTarget(role, { referenceType, referenceId } = {}) {
  const id = referenceId === null || referenceId === undefined || referenceId === '' ? null : referenceId
  switch (referenceType) {
    case 'ORDER':
      if (role === ROLES.CUSTOMER) return id ? `/cliente/pedidos/${id}` : '/cliente/pedidos'
      if (role === ROLES.SELLER) return id ? `/vendedor/pedidos/${id}` : '/vendedor/pedidos'
      if (role === ROLES.SUPERADMIN) return '/admin/pedidos'
      return null
    case 'PRODUCT':
      if (role === ROLES.SELLER) return id ? `/vendedor/productos/${id}` : '/vendedor/productos'
      return null
    case 'STORE':
      if (role === ROLES.SELLER) return '/vendedor/tienda'
      if (role === ROLES.SUPERADMIN) return '/admin/tiendas'
      return null
    case 'SALE':
      return role === ROLES.SELLER ? '/vendedor/ventas' : null
    default:
      return null
  }
}
