import { Banknote, Bike, CreditCard, ShoppingBag } from 'lucide-react'
import { Badge } from '../../../../shared/components'
import { deliveryTypeLabel, PAYMENT_STATUS_TONES, paymentStatusLabel } from '../../../../shared/utils/orders'

/** Modalidad de entrega con ícono. */
export function DeliveryTypeBadge({ type }) {
  const Icon = type === 'DELIVERY' ? Bike : ShoppingBag
  return (
    <Badge tone={type === 'DELIVERY' ? 'accent' : 'brand'}>
      <Icon className="size-3.5" aria-hidden="true" />
      {type === 'DELIVERY' ? 'A domicilio' : deliveryTypeLabel(type)}
    </Badge>
  )
}

/** Método de pago y, si es en línea, su estado. En efectivo se cobra al entregar. */
export function PaymentBadge({ method, status }) {
  if (method === 'CASH') {
    return (
      <Badge tone={status === 'PAID' ? 'success' : 'neutral'}>
        <Banknote className="size-3.5" aria-hidden="true" />
        {status === 'PAID' ? 'Efectivo · pagado' : 'Efectivo al entregar'}
      </Badge>
    )
  }
  return (
    <Badge tone={PAYMENT_STATUS_TONES[status] ?? 'neutral'}>
      <CreditCard className="size-3.5" aria-hidden="true" />
      En línea · {paymentStatusLabel(status).toLowerCase()}
    </Badge>
  )
}
