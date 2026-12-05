export const ROLES = Object.freeze({
  SUPERADMIN: 'SUPERADMIN',
  SELLER: 'SELLER',
  CUSTOMER: 'CUSTOMER',
})

export const ROLE_LABELS = Object.freeze({
  SUPERADMIN: 'Administrador',
  SELLER: 'Vendedor',
  CUSTOMER: 'Cliente',
})

export const ROLE_OPTIONS = Object.values(ROLES).map((value) => ({ value, label: ROLE_LABELS[value] }))

/** Ruta de inicio de cada rol después de iniciar sesión. */
export const HOME_BY_ROLE = Object.freeze({
  SUPERADMIN: '/admin',
  SELLER: '/vendedor',
  CUSTOMER: '/cliente',
})

export function homePathFor(role) {
  return HOME_BY_ROLE[role] ?? '/login'
}
