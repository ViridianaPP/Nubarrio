import { Badge } from '../../../shared/components'
import { ROLE_LABELS, ROLES } from '../../../shared/utils/roles'

const ROLE_TONES = { [ROLES.SUPERADMIN]: 'info', [ROLES.SELLER]: 'accent', [ROLES.CUSTOMER]: 'brand' }

export function RoleBadge({ role }) {
  return <Badge tone={ROLE_TONES[role]}>{ROLE_LABELS[role] ?? role}</Badge>
}

export function StatusBadge({ active }) {
  return (
    <Badge tone={active ? 'success' : 'danger'} dot>
      {active ? 'Activo' : 'Suspendido'}
    </Badge>
  )
}
