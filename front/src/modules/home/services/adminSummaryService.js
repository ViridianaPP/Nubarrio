import { ACTIVE_ORDER_STATUSES, SERVER_ORDER_STATUSES } from '../../../shared/utils/orders'
import { ROLES } from '../../../shared/utils/roles'
import { listOrders } from '../../admin-orders/services/orderService'
import { listStores, STORE_STATUS } from '../../admin-stores/services/storeService'
import { listCategories } from '../../categories/services/categoryService'
import { listUsers } from '../../users/services/userService'

/**
 * Resumen del inicio del administrador. No hay un endpoint de estadísticas: se usan los
 * listados paginados con size=1 y se lee `totalElements` de cada filtro.
 *
 * Cada sección se resuelve por separado: si una falla (p. ej. el módulo de pedidos no está
 * desplegado), las demás se muestran igual. Cada sección es `{ data }` o `{ error }`.
 */
export async function getAdminSummary(_params, { signal } = {}) {
  const count = async (listFn, filters) => (await listFn({ ...filters, page: 0, size: 1 }, { signal })).totalElements

  const sections = await Promise.allSettled([
    (async () => {
      const [customers, sellers, admins] = await Promise.all(
        [ROLES.CUSTOMER, ROLES.SELLER, ROLES.SUPERADMIN].map((role) => count(listUsers, { role })),
      )
      return { customers, sellers, admins, total: customers + sellers + admins }
    })(),
    (async () => {
      const [active, suspended] = await Promise.all(
        [STORE_STATUS.ACTIVE, STORE_STATUS.SUSPENDED].map((status) => count(listStores, { status })),
      )
      return { active, suspended, total: active + suspended }
    })(),
    (async () => {
      const counts = await Promise.all(SERVER_ORDER_STATUSES.map((status) => count(listOrders, { status })))
      const byStatus = Object.fromEntries(SERVER_ORDER_STATUSES.map((status, index) => [status, counts[index]]))
      const inProgress = ACTIVE_ORDER_STATUSES.reduce((sum, status) => sum + byStatus[status], 0)
      return { byStatus, inProgress, total: counts.reduce((sum, value) => sum + value, 0) }
    })(),
    (async () => {
      const [active, total] = await Promise.all([count(listCategories, { active: true }), count(listCategories, {})])
      return { active, total }
    })(),
  ])

  // Si todo falló (sin conexión, sesión vencida…), se trata como un error de la pantalla.
  if (sections.every((section) => section.status === 'rejected')) throw sections[0].reason

  const [users, stores, orders, categories] = sections.map((section) =>
    section.status === 'fulfilled' ? { data: section.value } : { error: section.reason },
  )
  return { users, stores, orders, categories }
}
