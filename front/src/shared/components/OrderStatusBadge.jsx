import {
  ORDER_STATUS_TONES,
  PAYMENT_STATUS_TONES,
  orderStatusLabel,
  paymentStatusLabel,
} from '../utils/orders'
import { Badge } from './Badge'

/** Estado de un pedido con el mismo color y texto en toda la app. */
export function OrderStatusBadge({ status, className }) {
  return (
    <Badge tone={ORDER_STATUS_TONES[status] ?? 'neutral'} dot className={className}>
      {orderStatusLabel(status)}
    </Badge>
  )
}

/** Estado del pago de un pedido. */
export function PaymentStatusBadge({ status, className }) {
  return (
    <Badge tone={PAYMENT_STATUS_TONES[status] ?? 'neutral'} className={className}>
      {paymentStatusLabel(status)}
    </Badge>
  )
}
