import { ArrowLeft, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { Alert, Button, Card, ConfirmDialog, ErrorState, LoadingScreen, PageHeader } from '../../../shared/components'
import { buttonClasses } from '../../../shared/components/styles'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { formatCurrency } from '../../../shared/utils/format'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { CardPaymentForm } from '../components/CardPaymentForm'
import { OrderSuccess } from '../components/OrderSuccess'
import { cancelOrder, getMyOrder, getMyOrderQr, payOrder } from '../services/orderService'
import { DELIVERY_TYPE_LABELS, needsPayment } from '../../../shared/utils/orders'

export default function PaymentPage() {
  const { orderId } = useParams()
  useDocumentTitle('Pagar pedido')
  const navigate = useNavigate()
  const online = useOnlineStatus()
  const params = useMemo(() => ({ orderId }), [orderId])
  const { data: order, error, reload } = useQuery(getMyOrder, params)
  const [declined, setDeclined] = useState('')
  const [paid, setPaid] = useState(null)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  if (paid) return <OrderSuccess order={paid} title="¡Pago aprobado!" />
  if (error && !order) return <ErrorState error={error} onRetry={reload} />
  if (!order) return <LoadingScreen label="Cargando pedido…" />
  if (!needsPayment(order)) return <Navigate to={`/cliente/pedidos/${order.id}`} replace />

  const pay = async (card) => {
    setDeclined('')
    try {
      const { data } = await payOrder(order.id, card)
      getMyOrderQr({ orderId: order.id }).catch(() => {})
      setPaid(data)
      window.scrollTo({ top: 0 })
      return true
    } catch (payError) {
      if (payError.status === 402) {
        setDeclined(payError.message || 'Tu banco rechazó el pago.')
        return false
      }
      notifyError(payError)
      return false
    }
  }

  const confirmCancel = async () => {
    setCancelling(true)
    try {
      await cancelOrder(order.id)
      notifySuccess('Pedido cancelado')
      navigate(`/cliente/pedidos/${order.id}`, { replace: true })
    } catch (cancelError) {
      notifyError(cancelError)
      setCancelling(false)
    }
  }

  return (
    <>
      <Link to={`/cliente/pedidos/${order.id}`} className={buttonClasses({ variant: 'ghost', className: '-ml-3 mb-3' })}>
        <ArrowLeft className="size-5" aria-hidden="true" />
        Detalle del pedido
      </Link>
      <PageHeader
        eyebrow={`Pedido #${order.id} · ${order.storeName}`}
        title="Pago en línea"
        description="Tu pedido se confirmará en cuanto se apruebe el pago."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <Card className="p-5 sm:p-6">
          {declined && (
            <Alert tone="error" title="Pago rechazado" className="mb-4">
              {declined} Revisa los datos o intenta con otra tarjeta. También puedes cancelar el pedido.
            </Alert>
          )}
          {!online && (
            <Alert tone="warning" title="Sin conexión" className="mb-4">
              Necesitas internet para pagar. Tu pedido sigue apartado como pendiente de pago.
            </Alert>
          )}
          <CardPaymentForm amount={order.total} onPay={pay} disabled={!online} />
        </Card>

        <aside className="space-y-4 lg:sticky lg:top-10">
          <Card className="p-5">
            <h2 className="font-extrabold text-stone-900">Resumen</h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-stone-600">Entrega</dt>
                <dd className="font-bold">{DELIVERY_TYPE_LABELS[order.deliveryType]}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Productos</dt>
                <dd className="font-bold tabular-nums">{formatCurrency(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Envío</dt>
                <dd className="font-bold tabular-nums">
                  {order.deliveryType === 'DELIVERY' ? formatCurrency(order.deliveryFee) : '—'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-stone-100 pt-2">
                <dt className="font-extrabold">Total a pagar</dt>
                <dd className="text-2xl font-black tabular-nums">{formatCurrency(order.total)}</dd>
              </div>
            </dl>
          </Card>
          <Button variant="danger-ghost" icon={XCircle} block onClick={() => setCancelOpen(true)} disabled={!online}>
            Cancelar pedido
          </Button>
        </aside>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        tone="danger"
        loading={cancelling}
        title={`¿Cancelar el pedido #${order.id}?`}
        description="Se liberarán los productos apartados y no se hará ningún cargo."
        confirmLabel="Cancelar pedido"
        cancelLabel="Volver"
        onConfirm={confirmCancel}
        onCancel={() => setCancelOpen(false)}
      />
    </>
  )
}
