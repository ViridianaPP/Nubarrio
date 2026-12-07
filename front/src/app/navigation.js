import {
  ClipboardList,
  LayoutDashboard,
  Package,
  PackageCheck,
  ReceiptText,
  ScanBarcode,
  ShoppingCart,
  Store,
  Tags,
  UserRound,
  Users,
} from 'lucide-react'
import { CartNavBadge } from '../modules/customer/components/CartNavBadge'
import { SellerOrdersBadge } from '../modules/seller/orders/components/SellerOrdersBadge'
import { ROLES } from '../shared/utils/roles'

/**
 * Navegación principal por rol. Los siguientes módulos (tiendas, categorías,
 * productos, pedidos…) agregan aquí sus entradas.
 * `badge` (opcional): componente que se pinta junto a la entrada, p. ej. la cantidad del carrito.
 * `highlight` (opcional): acceso principal del rol (p. ej. el punto de venta); se resalta en la barra inferior.
 */
const NAVIGATION_BY_ROLE = {
  [ROLES.SUPERADMIN]: [
    { to: '/admin', label: 'Inicio', icon: LayoutDashboard, end: true },
    { to: '/admin/usuarios', label: 'Usuarios', icon: Users },
    { to: '/admin/tiendas', label: 'Tiendas', icon: Store },
    { to: '/admin/categorias', label: 'Categorías', icon: Tags },
    { to: '/admin/pedidos', label: 'Pedidos', icon: ClipboardList },
  ],
  [ROLES.SELLER]: [
    { to: '/vendedor', label: 'Inicio', icon: LayoutDashboard, end: true },
    { to: '/vendedor/vender', label: 'Vender', icon: ScanBarcode, highlight: true },
    { to: '/vendedor/pedidos', label: 'Pedidos', icon: PackageCheck, badge: SellerOrdersBadge },
    { to: '/vendedor/productos', label: 'Productos', icon: Package },
    { to: '/vendedor/ventas', label: 'Ventas', icon: ReceiptText },
    { to: '/vendedor/inventario', label: 'Inventario', icon: ClipboardList },
    { to: '/vendedor/tienda', label: 'Mi tienda', icon: Store },
  ],
  [ROLES.CUSTOMER]: [
    { to: '/cliente', label: 'Tiendas', icon: Store, end: true },
    { to: '/cliente/carrito', label: 'Carrito', icon: ShoppingCart, badge: CartNavBadge },
    { to: '/cliente/pedidos', label: 'Mis pedidos', icon: ReceiptText },
  ],
}

const PROFILE_ITEM = { to: '/perfil', label: 'Perfil', icon: UserRound }

export function navigationFor(role) {
  return [...(NAVIGATION_BY_ROLE[role] ?? []), PROFILE_ITEM]
}
