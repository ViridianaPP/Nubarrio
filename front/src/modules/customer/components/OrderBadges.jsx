import { Badge } from '../../../shared/components'
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_TONES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONES,
} from '../utils/orderLabels'

export function OrderStatusBadge({ status, className }) {
  return (
    <Badge tone={ORDER_STATUS_TONES[status] ?? 'neutral'} dot className={className}>
      {ORDER_STATUS_LABELS[status] ?? status}
    </Badge>
  )
}

export function PaymentStatusBadge({ status, className }) {
  return (
    <Badge tone={PAYMENT_STATUS_TONES[status] ?? 'neutral'} className={className}>
      {PAYMENT_STATUS_LABELS[status] ?? status}
    </Badge>
  )
}
