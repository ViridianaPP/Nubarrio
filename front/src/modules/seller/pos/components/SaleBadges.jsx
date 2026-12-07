import { CircleCheck, CloudUpload, TriangleAlert, XCircle } from 'lucide-react'
import { Badge } from '../../../../shared/components'
import { LOCAL_SALE_STATE } from '../sync/sales'

const LOCAL = {
  [LOCAL_SALE_STATE.PENDING]: { tone: 'warning', label: 'Guardada en el dispositivo (pendiente)', short: 'Pendiente', icon: CloudUpload },
  [LOCAL_SALE_STATE.SYNCED]: { tone: 'success', label: 'Sincronizada', short: 'Sincronizada', icon: CircleCheck },
  [LOCAL_SALE_STATE.CONFLICT]: { tone: 'accent', label: 'Sincronizada con conflicto de stock', short: 'Con conflicto', icon: TriangleAlert },
  [LOCAL_SALE_STATE.REJECTED]: { tone: 'danger', label: 'Rechazada', short: 'Rechazada', icon: XCircle },
}

/** Estado de sincronización de una venta hecha en este dispositivo. */
export function LocalSaleBadge({ state, short = false }) {
  const config = LOCAL[state] ?? LOCAL[LOCAL_SALE_STATE.PENDING]
  const Icon = config.icon
  return (
    <Badge tone={config.tone} className="gap-1">
      <Icon className="size-3.5" aria-hidden="true" />
      {short ? config.short : config.label}
    </Badge>
  )
}

/** Estado de una venta en el servidor. */
export function SaleStatusBadge({ status }) {
  return status === 'CANCELLED' ? (
    <Badge tone="danger" dot>
      Cancelada
    </Badge>
  ) : (
    <Badge tone="success" dot>
      Completada
    </Badge>
  )
}

export function ConflictBadge() {
  return (
    <Badge tone="accent" className="gap-1">
      <TriangleAlert className="size-3.5" aria-hidden="true" />
      Conflicto de stock
    </Badge>
  )
}

export function OfflineSaleBadge() {
  return <Badge tone="neutral">Sin conexión</Badge>
}
