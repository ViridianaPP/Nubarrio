import { CloudUpload, ReceiptText, Store } from 'lucide-react'
import { Link } from 'react-router'
import { Badge, Card } from '../../../shared/components'
import { buttonClasses } from '../../../shared/components/styles'
import { formatCurrency } from '../../../shared/utils/format'
import { DELIVERY_TYPE_LABELS, orderStatusLabel, ORDER_STATUS, PAYMENT_METHOD_LABELS } from '../../../shared/utils/orders'

/** Pantalla tras guardar un pedido sin conexión: deja claro que todavía NO está confirmado. */
export function OfflineOrderSaved({ entry }) {
  const { payload, meta } = entry
  return (
    <Card className="mx-auto max-w-xl overflow-hidden text-center">
      <div className="awning" aria-hidden="true" />
      <div className="px-6 pt-8 pb-6 sm:px-10">
        <span className="mx-auto flex size-20 items-center justify-center rounded-full bg-amber-50 text-amber-700 ring-8 ring-amber-50/60">
          <CloudUpload className="size-11" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-black text-stone-900 sm:text-3xl" tabIndex={-1}>
          Pedido guardado sin conexión
        </h1>
        <p className="mt-2 text-stone-600">
          En <strong className="text-stone-900">{meta?.storeName}</strong>
        </p>
        <Badge tone="warning" dot className="mt-3">
          {orderStatusLabel(ORDER_STATUS.PENDING_SYNC)}
        </Badge>
        <dl className="mx-auto mt-5 grid max-w-sm grid-cols-2 gap-3 text-left text-sm">
          <div className="rounded-xl bg-cream p-3">
            <dt className="text-stone-500">Entrega</dt>
            <dd className="font-bold text-stone-900">{DELIVERY_TYPE_LABELS[payload.deliveryType]}</dd>
          </div>
          <div className="rounded-xl bg-cream p-3">
            <dt className="text-stone-500">Pago</dt>
            <dd className="font-bold text-stone-900">{PAYMENT_METHOD_LABELS[payload.paymentMethod]}</dd>
          </div>
          <div className="col-span-2 rounded-xl bg-cream p-3">
            <dt className="text-stone-500">Total estimado</dt>
            <dd className="text-xl font-black text-stone-900">{formatCurrency(meta?.total)}</dd>
          </div>
        </dl>
        <p className="mt-5 rounded-xl bg-amber-50 p-3 text-left text-sm text-amber-950 ring-1 ring-amber-200 ring-inset">
          <strong className="font-bold">Tu pedido aún no está confirmado</strong> y no aparta los productos. Se enviará
          solo en cuanto vuelvas a tener internet; entonces la tienda revisará la disponibilidad y te avisaremos el
          resultado. Tu carrito se conserva hasta que se confirme.
        </p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link to="/cliente/pedidos" className={buttonClasses({ size: 'lg' })}>
            <ReceiptText className="size-5" aria-hidden="true" />
            Ver mis pedidos
          </Link>
          <Link to="/cliente" className={buttonClasses({ variant: 'secondary', size: 'lg' })}>
            <Store className="size-5" aria-hidden="true" />
            Seguir explorando
          </Link>
        </div>
      </div>
    </Card>
  )
}
