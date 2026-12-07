import { ArrowLeft, Bike, CreditCard, MapPin, Phone, QrCode, ShoppingBag, XCircle } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Field,
  LoadingScreen,
  OrderStatusBadge,
  PaymentStatusBadge,
} from '../../../shared/components'
import { buttonClasses, controlClasses } from '../../../shared/components/styles'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { cn } from '../../../shared/utils/cn'
import { fileUrl } from '../../../shared/utils/files'
import { formatCurrency, formatDateTime, formatPhone } from '../../../shared/utils/format'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { CachedDataNotice } from '../components/CachedDataNotice'
import { OrderTimeline } from '../components/OrderTimeline'
import { useAutoRefresh } from '../hooks/useAutoRefresh'
import { cancelOrder, getMyOrder } from '../services/orderService'
import {
  canCustomerCancel,
  DELIVERY_TYPE_LABELS,
  isActiveOrderStatus,
  needsPayment,
  PAYMENT_METHOD_LABELS,
} from '../../../shared/utils/orders'

export default function OrderDetailPage() {
  const { orderId } = useParams()
  useDocumentTitle(`Pedido #${orderId}`)
  const online = useOnlineStatus()
  const params = useMemo(() => ({ orderId }), [orderId])
  const { data: order, error, reload } = useQuery(getMyOrder, params)
  useAutoRefresh(reload, { intervalMs: 30000, enabled: !order || isActiveOrderStatus(order.status) })

  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [cancelling, setCancelling] = useState(false)

  if (error && !order) {
    return (
      <>
        <BackLink />
        <ErrorState error={error} onRetry={reload} />
      </>
    )
  }
  if (!order) return <LoadingScreen label="Cargando pedido…" />

  const confirmCancel = async () => {
    setCancelling(true)
    try {
      const { message } = await cancelOrder(order.id, reason.trim())
      notifySuccess(message || 'Pedido cancelado')
      setCancelOpen(false)
      setReason('')
      reload()
    } catch (cancelError) {
      notifyError(cancelError)
    } finally {
      setCancelling(false)
    }
  }

  const delivery = order.deliveryType === 'DELIVERY'
  const showCached = order.fromCache || !online

  return (
    <>
      <BackLink />
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-1 text-sm font-bold tracking-wide text-accent-700 uppercase">{order.storeName}</p>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">Pedido #{order.id}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.status} paymentMethod={order.paymentMethod} />
            <PaymentStatusBadge status={order.paymentStatus} />
            <span className="text-sm text-stone-500">{formatDateTime(order.createdAt)}</span>
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          {order.qrAvailable && (
            <Link to={`/cliente/pedidos/${order.id}/qr`} className={buttonClasses({ size: 'lg' })}>
              <QrCode className="size-5" aria-hidden="true" />
              Mostrar QR
            </Link>
          )}
          {needsPayment(order) && (
            <Link to={`/cliente/pedidos/${order.id}/pagar`} className={buttonClasses({ variant: 'accent', size: 'lg' })}>
              <CreditCard className="size-5" aria-hidden="true" />
              Pagar {formatCurrency(order.total)}
            </Link>
          )}
        </div>
      </header>

      {showCached && (
        <CachedDataNotice cachedAt={order.cachedAt} className="mb-4">
          Es la última información guardada; el estado se actualizará al volver la conexión.
        </CachedDataNotice>
      )}
      {order.statusReason && (
        <Alert tone={order.status === 'REJECTED' || order.status === 'CANCELLED' ? 'error' : 'info'} className="mb-4" title="Motivo">
          {order.statusReason}
        </Alert>
      )}
      {order.stockIssues?.length > 0 && (
        <Alert tone="warning" className="mb-4" title="Productos sin existencias suficientes">
          <ul className="mt-1 list-disc pl-5">
            {order.stockIssues.map((issue) => (
              <li key={issue.productId}>
                {issue.name}: pediste {issue.requested}, {issue.available === 0 ? 'agotado' : `disponibles ${issue.available}`}
              </li>
            ))}
          </ul>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-extrabold text-stone-900">Productos</h2>
            <ul className="divide-y divide-stone-100">
              {order.items.map((item) => (
                <li key={item.id ?? item.productId} className="flex items-start justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-bold text-stone-900">{item.productName}</p>
                    <p className="text-sm text-stone-600">
                      {item.quantity} × {formatCurrency(item.unitPrice)}
                    </p>
                  </div>
                  <p className="font-extrabold whitespace-nowrap tabular-nums">{formatCurrency(item.subtotal)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-2 space-y-1.5 border-t border-stone-100 pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-stone-600">Subtotal</dt>
                <dd className="font-bold tabular-nums">{formatCurrency(order.subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Envío</dt>
                <dd className="font-bold tabular-nums">{delivery ? formatCurrency(order.deliveryFee) : '—'}</dd>
              </div>
              <div className="flex items-baseline justify-between pt-1">
                <dt className="font-extrabold text-stone-900">Total</dt>
                <dd className="text-2xl font-black tabular-nums">{formatCurrency(order.total)}</dd>
              </div>
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-stone-900">
              {delivery ? <Bike className="size-5 text-brand-700" aria-hidden="true" /> : <ShoppingBag className="size-5 text-brand-700" aria-hidden="true" />}
              {DELIVERY_TYPE_LABELS[order.deliveryType]}
            </h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              {delivery ? (
                <InfoItem label="Entregar en" icon={MapPin} className="sm:col-span-2">
                  {order.deliveryAddress}
                  {Number.isFinite(order.deliveryLatitude) && (
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${order.deliveryLatitude}&mlon=${order.deliveryLongitude}#map=18/${order.deliveryLatitude}/${order.deliveryLongitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 block font-bold text-brand-800 underline underline-offset-2"
                    >
                      Ver punto en el mapa
                    </a>
                  )}
                </InfoItem>
              ) : (
                <InfoItem label="Recoger en" icon={MapPin} className="sm:col-span-2">
                  {order.storeAddress || order.storeName}
                </InfoItem>
              )}
              <InfoItem label="Tu teléfono" icon={Phone}>
                {formatPhone(order.contactPhone)}
              </InfoItem>
              {order.storePhone && (
                <InfoItem label="Teléfono de la tienda" icon={Phone}>
                  <a href={`tel:${order.storePhone}`} className="font-bold text-brand-800 underline underline-offset-2">
                    {formatPhone(order.storePhone)}
                  </a>
                </InfoItem>
              )}
              {order.deliveryNotes && (
                <InfoItem label="Indicaciones" className="sm:col-span-2">
                  {order.deliveryNotes}
                </InfoItem>
              )}
              {order.deliveryReferencePhotoUrl && (
                <InfoItem label="Foto de referencia" className="sm:col-span-2">
                  <img
                    src={fileUrl(order.deliveryReferencePhotoUrl)}
                    alt="Foto de referencia del domicilio"
                    className="mt-1 max-h-56 rounded-xl object-cover"
                    loading="lazy"
                  />
                </InfoItem>
              )}
              {order.deliveredAt && (
                <InfoItem label="Entregado">
                  {formatDateTime(order.deliveredAt)}
                  {order.deliveredByName && ` por ${order.deliveredByName}`}
                </InfoItem>
              )}
            </dl>
          </Card>

          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-extrabold text-stone-900">Pago</h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <InfoItem label="Método">{PAYMENT_METHOD_LABELS[order.paymentMethod]}</InfoItem>
              <InfoItem label="Estado">
                <PaymentStatusBadge status={order.paymentStatus} />
              </InfoItem>
              {order.cardLast4 && <InfoItem label="Tarjeta">•••• {order.cardLast4}</InfoItem>}
              {order.paymentReference && <InfoItem label="Referencia" className="break-all">{order.paymentReference}</InfoItem>}
            </dl>
          </Card>
        </div>

        <div className="space-y-6 lg:sticky lg:top-10">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-extrabold text-stone-900">Seguimiento</h2>
            <OrderTimeline order={order} />
          </Card>
          {canCustomerCancel(order) && (
            <Button
              variant="danger-ghost"
              icon={XCircle}
              block
              onClick={() => setCancelOpen(true)}
              disabled={!online}
              title={online ? undefined : 'Necesitas conexión para cancelar'}
            >
              Cancelar pedido
            </Button>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={cancelOpen}
        tone="danger"
        loading={cancelling}
        title={`¿Cancelar el pedido #${order.id}?`}
        description={
          order.paymentStatus === 'PAID'
            ? 'La tienda dejará de prepararlo y se reembolsará tu pago.'
            : 'La tienda dejará de prepararlo. Esta acción no se puede deshacer.'
        }
        confirmLabel="Cancelar pedido"
        cancelLabel="Volver"
        onConfirm={confirmCancel}
        onCancel={() => setCancelOpen(false)}
      >
        <Field id="cancel-reason" label="Motivo (opcional)">
          <textarea
            id="cancel-reason"
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className={cn(controlClasses(false), 'py-2.5')}
          />
        </Field>
      </ConfirmDialog>
    </>
  )
}

function BackLink() {
  return (
    <Link to="/cliente/pedidos" className={buttonClasses({ variant: 'ghost', className: '-ml-3 mb-3' })}>
      <ArrowLeft className="size-5" aria-hidden="true" />
      Mis pedidos
    </Link>
  )
}

function InfoItem({ label, icon: Icon, className, children }) {
  return (
    <div className={className}>
      <dt className="flex items-center gap-1.5 font-semibold text-stone-500">
        {Icon && <Icon className="size-4" aria-hidden="true" />}
        {label}
      </dt>
      <dd className="mt-0.5 text-stone-900">{children}</dd>
    </div>
  )
}
