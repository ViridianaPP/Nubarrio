import { CircleCheckBig, QrCode, ReceiptText } from 'lucide-react'
import { Link } from 'react-router'
import { Card } from '../../../shared/components'
import { buttonClasses } from '../../../shared/components/styles'
import { formatCurrency } from '../../../shared/utils/format'
import { DELIVERY_TYPE_LABELS, PAYMENT_METHOD_LABELS } from '../../../shared/utils/orders'

/** Pantalla de éxito tras confirmar un pedido (efectivo o pago aprobado). */
export function OrderSuccess({ order, title = '¡Pedido confirmado!' }) {
  const pickup = order.deliveryType === 'PICKUP'
  return (
    <Card className="mx-auto max-w-xl overflow-hidden text-center">
      <div className="awning" aria-hidden="true" />
      <div className="px-6 pt-8 pb-6 sm:px-10">
        <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-8 ring-emerald-50/60">
          <CircleCheckBig className="size-11" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-black text-stone-900 sm:text-3xl" tabIndex={-1}>
          {title}
        </h1>
        <p className="mt-2 text-stone-600">
          Pedido <strong className="text-stone-900">#{order.id}</strong> en{' '}
          <strong className="text-stone-900">{order.storeName}</strong>
        </p>
        <dl className="mx-auto mt-5 grid max-w-sm grid-cols-2 gap-3 text-left text-sm">
          <div className="rounded-xl bg-cream p-3">
            <dt className="text-stone-500">Entrega</dt>
            <dd className="font-bold text-stone-900">{DELIVERY_TYPE_LABELS[order.deliveryType]}</dd>
          </div>
          <div className="rounded-xl bg-cream p-3">
            <dt className="text-stone-500">Pago</dt>
            <dd className="font-bold text-stone-900">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</dd>
          </div>
          <div className="col-span-2 rounded-xl bg-cream p-3">
            <dt className="text-stone-500">Total</dt>
            <dd className="text-xl font-black text-stone-900">{formatCurrency(order.total)}</dd>
          </div>
        </dl>
        <p className="mt-5 text-sm text-stone-600">
          {pickup
            ? 'Cuando la tienda lo tenga listo, muestra tu código QR al recogerlo.'
            : 'Muestra tu código QR a quien te entregue el pedido.'}{' '}
          Lo guardamos en tu teléfono para que funcione aunque no tengas datos.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link to={`/cliente/pedidos/${order.id}/qr`} className={buttonClasses({ size: 'lg' })}>
            <QrCode className="size-5" aria-hidden="true" />
            Mostrar QR
          </Link>
          <Link to={`/cliente/pedidos/${order.id}`} className={buttonClasses({ variant: 'secondary', size: 'lg' })}>
            <ReceiptText className="size-5" aria-hidden="true" />
            Ver mi pedido
          </Link>
        </div>
      </div>
    </Card>
  )
}
