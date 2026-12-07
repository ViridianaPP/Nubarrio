import { ClipboardList, House, LayoutDashboard, Package, Store, Tags, UserRound, Users } from 'lucide-react'
import { ROLES } from '../shared/utils/roles'

/**
 * Navegación principal por rol. Los siguientes módulos (tiendas, categorías,
 * productos, pedidos…) agregan aquí sus entradas.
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
    { to: '/vendedor/productos', label: 'Productos', icon: Package },
    { to: '/vendedor/inventario', label: 'Inventario', icon: ClipboardList },
    { to: '/vendedor/tienda', label: 'Mi tienda', icon: Store },
  ],
  [ROLES.CUSTOMER]: [{ to: '/cliente', label: 'Inicio', icon: House, end: true }],
}

const PROFILE_ITEM = { to: '/perfil', label: 'Perfil', icon: UserRound }

export function navigationFor(role) {
  return [...(NAVIGATION_BY_ROLE[role] ?? []), PROFILE_ITEM]
}
