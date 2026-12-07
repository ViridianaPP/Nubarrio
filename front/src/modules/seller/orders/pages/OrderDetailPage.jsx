import {
  ArrowLeft,
  Banknote,
  Bike,
  ImageIcon,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  ShoppingBag,
  UserRound,
  XCircle,
} from 'lucide-react'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  Alert,
  Button,
  Card,
  ErrorState,
  LoadingScreen,
  Modal,
  OrderStatusBadge,
  PaymentStatusBadge,
  Skeleton,
} from '../../../../shared/components'
import { buttonClasses } from '../../../../shared/components/styles'
import { fileUrl } from '../../../../shared/utils/files'
import { useDocumentTitle } from '../../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../../shared/hooks/useQuery'
import { formatCurrency, formatPhone } from '../../../../shared/utils/format'
import { isFinalOrderStatus, ORDER_STATUS, paymentMethodLabel } from '../../../../shared/utils/orders'
import { useSeller } from '../../hooks/sellerContext'
import { DeliveryTypeBadge } from '../components/OrderMeta'
import { OrderTimeline } from '../components/OrderTimeline'
import { PickList } from '../components/PickList'
import { ReasonDialog } from '../components/ReasonDialog'
import { StoreRequired } from '../components/StoreRequired'
import { useNow } from '../hooks/useNow'
import { useOrderActions } from '../hooks/useOrderActions'
import { usePolling } from '../hooks/usePolling'
import { getStoreOrder } from '../services/storeOrderService'
import { directionsUrl, hasPoint, telUrl, whatsappUrl } from '../utils/contact'
import { formatOrderDateTime, formatOrderRelative } from '../utils/dates'
import { markSeen } from '../utils/seen'
import { amountToCollect, CANCEL_REASONS, canCancel, canReject, primaryAction, REJECT_REASONS } from '../utils/stages'

const DeliveryPointMap = lazy(() => import('../components/DeliveryPointMap'))

export default function OrderDetailPage() {
  const { orderId } = useParams()
  useDocumentTitle(`Pedido #${orderId}`)
  return (
    <StoreRequired>
      <OrderDetail key={orderId} orderId={orderId} />
    </StoreRequired>
  )
}

function OrderDetail({ orderId }) {
  const navigate = useNavigate()
  const online = useOnlineStatus()
  const { store, canWrite, suspended } = useSeller()
  const now = useNow(30000)
  const params = useMemo(() => ({ orderId }), [orderId])
  const { data: fetched, error, reload } = useQuery(getStoreOrder, params)
  // La respuesta de un cambio de estado ya trae el pedido actualizado: se muestra sin esperar.
  const [updated, setUpdated] = useState(null)
  const order = updated && fetched && updated.updatedAt >= fetched.updatedAt ? updated : fetched

  const active = order ? !isFinalOrderStatus(order.status) : true
  usePolling(reload, { intervalMs: 30000, enabled: active, immediate: false })

  useEffect(() => {
    if (fetched) markSeen(fetched.id)
  }, [fetched])

  const onChanged = useCallback(
    (next) => {
      if (next) setUpdated(next)
      else reload()
    },
    [reload],
  )
  const { changeStatus, pending } = useOrderActions({ onChanged })
  const [dialog, setDialog] = useState(null)

  if (error && !order) {
    return (
      <>
        <BackLink />
        <ErrorState error={error} onRetry={reload} />
      </>
    )
  }
  if (!order) return <LoadingScreen label="Cargando pedido…" />

  const action = primaryAction(order)
  const disabled = !online || !canWrite
  const disabledReason = !online ? 'Necesitas conexión para cambiar el pedido' : suspended ? 'Tu tienda está suspendida' : undefined
  const delivery = order.deliveryType === 'DELIVERY'
  const picking = order.status === ORDER_STATUS.CONFIRMED || order.status === ORDER_STATUS.PREPARING
  const collect = amountToCollect(order)

  const confirmDialog = async (reason) => {
    const done = await changeStatus(order, dialog === 'reject' ? ORDER_STATUS.REJECTED : ORDER_STATUS.CANCELLED, reason)
    if (done) setDialog(null)
  }

  const actionButton = action && (
    action.kind === 'deliver' ? (
      <Button
        variant="accent"
        size="lg"
        icon={action.icon}
        className="w-full sm:w-auto"
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        onClick={() => navigate(`/vendedor/entregar?pedido=${order.id}`)}
      >
        Validar entrega
      </Button>
    ) : (
      <Button
        size="lg"
        icon={action.icon}
        className="w-full sm:w-auto"
        disabled={disabled}
        title={disabled ? disabledReason : undefined}
        loading={pending?.status === action.status}
        onClick={() => changeStatus(order, action.status)}
      >
        {action.label}
      </Button>
    )
  )

  return (
    <>
      <BackLink />
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="mb-1 text-sm font-bold tracking-wide text-accent-700 uppercase">
            {formatOrderRelative(order.createdAt, now)} · {formatOrderDateTime(order.createdAt)}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">Pedido #{order.id}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <OrderStatusBadge status={order.status} />
            <DeliveryTypeBadge type={order.deliveryType} />
          </div>
        </div>
        {actionButton}
      </header>

      {!online && (
        <Alert tone="warning" title="Sin conexión" className="mb-4">
          Ves la última información cargada. Para cambiar el pedido o validar la entrega necesitas internet.
        </Alert>
      )}
      {order.status === ORDER_STATUS.PENDING_CONFIRMATION && (
        <Alert tone="info" title="Esperando el pago en línea" className="mb-4">
          El pedido se confirmará solo cuando el cliente termine de pagar. Mientras tanto no lo prepares.
        </Alert>
      )}
      {order.statusReason && (
        <Alert tone={order.status === 'REJECTED' || order.status === 'CANCELLED' ? 'error' : 'info'} className="mb-4" title="Motivo">
          {order.statusReason}
        </Alert>
      )}
      {collect !== null && !isFinalOrderStatus(order.status) && (
        <div className="mb-4 flex items-center gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-200 ring-inset">
          <Banknote className="size-7 shrink-0 text-amber-700" aria-hidden="true" />
          <p className="text-amber-950">
            Pago en efectivo: <strong className="text-lg font-black">cobra {formatCurrency(collect)}</strong> al entregar.
          </p>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-extrabold text-stone-900">
              Productos <span className="font-semibold text-stone-500">({order.items?.length ?? 0})</span>
            </h2>
            <PickList order={order} picking={picking} />
            <dl className="mt-2 space-y-1.5 border-t border-stone-100 pt-3 text-sm">
              <Row label="Subtotal" value={formatCurrency(order.subtotal)} />
              <Row label="Envío" value={delivery ? formatCurrency(order.deliveryFee) : '—'} />
              <div className="flex items-baseline justify-between pt-1">
                <dt className="font-extrabold text-stone-900">Total</dt>
                <dd className="text-2xl font-black tabular-nums">{formatCurrency(order.total)}</dd>
              </div>
            </dl>
          </Card>

          {delivery ? <DeliveryCard order={order} store={store} /> : <PickupCard order={order} />}
        </div>

        <div className="space-y-6 lg:sticky lg:top-10">
          <CustomerCard order={order} storeName={store?.name} />
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-extrabold text-stone-900">Pago</h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-1">
              <InfoItem label="Método">{paymentMethodLabel(order.paymentMethod)}</InfoItem>
              <InfoItem label="Estado">
                <PaymentStatusBadge status={order.paymentStatus} />
              </InfoItem>
              {order.cardLast4 && <InfoItem label="Tarjeta">•••• {order.cardLast4}</InfoItem>}
              {order.paymentReference && (
                <InfoItem label="Referencia" className="break-all">
                  {order.paymentReference}
                </InfoItem>
              )}
            </dl>
          </Card>
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-lg font-extrabold text-stone-900">Seguimiento</h2>
            <OrderTimeline order={order} />
            {order.deliveredAt && (
              <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 ring-1 ring-emerald-200 ring-inset">
                Entregado {formatOrderDateTime(order.deliveredAt)}
                {order.deliveredByName && ` por ${order.deliveredByName}`}.
              </p>
            )}
          </Card>
          {(canReject(order) || canCancel(order)) && (
            <Button
              variant="danger-ghost"
              icon={XCircle}
              block
              disabled={disabled}
              title={disabled ? disabledReason : undefined}
              onClick={() => setDialog(canReject(order) ? 'reject' : 'cancel')}
            >
              {canReject(order) ? 'Rechazar pedido' : 'Cancelar pedido'}
            </Button>
          )}
        </div>
      </div>

      <ReasonDialog
        open={dialog !== null}
        title={dialog === 'reject' ? `¿Rechazar el pedido #${order.id}?` : `¿Cancelar el pedido #${order.id}?`}
        description={
          dialog === 'reject'
            ? 'Las existencias apartadas vuelven al inventario y, si ya pagó en línea, se le reembolsa. El cliente verá el motivo.'
            : 'El pedido dejará de surtirse, las existencias vuelven al inventario y, si ya pagó en línea, se le reembolsa. El cliente verá el motivo.'
        }
        confirmLabel={dialog === 'reject' ? 'Rechazar pedido' : 'Cancelar pedido'}
        suggestions={dialog === 'reject' ? REJECT_REASONS : CANCEL_REASONS}
        loading={Boolean(pending)}
        onConfirm={confirmDialog}
        onClose={() => setDialog(null)}
      />
    </>
  )
}

function CustomerCard({ order, storeName }) {
  const phone = order.contactPhone
  const whatsapp = whatsappUrl(phone, `Hola${order.customerName ? ` ${order.customerName}` : ''}, te escribimos de ${storeName ?? 'la tienda'} sobre tu pedido #${order.id}.`)
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-stone-900">
        <UserRound className="size-5 text-brand-700" aria-hidden="true" />
        Cliente
      </h2>
      <p className="font-bold text-stone-900">{order.customerName || 'Cliente'}</p>
      <p className="text-sm text-stone-600">{phone ? formatPhone(phone) : 'Sin teléfono de contacto'}</p>
      {phone && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <a href={telUrl(phone)} className={buttonClasses({ variant: 'secondary' })} aria-label={`Llamar al ${formatPhone(phone)}`}>
            <Phone className="size-5" aria-hidden="true" />
            Llamar
          </a>
          {whatsapp && (
            <a href={whatsapp} target="_blank" rel="noreferrer" className={buttonClasses({ variant: 'secondary' })}>
              <MessageCircle className="size-5" aria-hidden="true" />
              WhatsApp
            </a>
          )}
        </div>
      )}
    </Card>
  )
}

function PickupCard({ order }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-2 flex items-center gap-2 text-lg font-extrabold text-stone-900">
        <ShoppingBag className="size-5 text-brand-700" aria-hidden="true" />
        Recoger en tienda
      </h2>
      <p className="text-stone-700">
        El cliente pasará por su pedido. Al recibirlo, escanea el QR que te muestre o captura su código de respaldo.
      </p>
      {order.deliveryNotes && (
        <dl className="mt-4 text-sm">
          <InfoItem label="Notas del cliente">{order.deliveryNotes}</InfoItem>
        </dl>
      )}
    </Card>
  )
}

function DeliveryCard({ order, store }) {
  const [photoOpen, setPhotoOpen] = useState(false)
  const point = hasPoint(order.deliveryLatitude, order.deliveryLongitude)
  const directions = directionsUrl(order.deliveryLatitude, order.deliveryLongitude)
  const photo = fileUrl(order.deliveryReferencePhotoUrl)

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold text-stone-900">
        <Bike className="size-5 text-brand-700" aria-hidden="true" />
        Entrega a domicilio
      </h2>
      {point && (
        <Suspense fallback={<Skeleton className="h-64 w-full rounded-2xl sm:h-72" />}>
          <DeliveryPointMap latitude={order.deliveryLatitude} longitude={order.deliveryLongitude} store={store} />
        </Suspense>
      )}
      <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
        <InfoItem label="Dirección" icon={MapPin} className="sm:col-span-2">
          <span className="text-base font-bold">{order.deliveryAddress || 'Sin dirección escrita'}</span>
        </InfoItem>
        {order.deliveryNotes && (
          <InfoItem label="Indicaciones" className="sm:col-span-2">
            {order.deliveryNotes}
          </InfoItem>
        )}
        {photo && (
          <InfoItem label="Foto de referencia" icon={ImageIcon} className="sm:col-span-2">
            <button
              type="button"
              onClick={() => setPhotoOpen(true)}
              className="group relative mt-1 block cursor-pointer overflow-hidden rounded-xl ring-1 ring-stone-900/10"
              aria-label="Ampliar la foto de referencia del domicilio"
            >
              <img src={photo} alt="" className="max-h-56 object-cover transition-transform group-hover:scale-105" loading="lazy" />
              <span className="absolute right-2 bottom-2 rounded-lg bg-stone-900/75 px-2 py-1 text-xs font-bold text-white">Ampliar</span>
            </button>
          </InfoItem>
        )}
      </dl>
      {directions && (
        <a
          href={directions}
          target="_blank"
          rel="noreferrer"
          className={buttonClasses({ variant: 'secondary', size: 'lg', block: true, className: 'mt-5' })}
        >
          <Navigation className="size-5" aria-hidden="true" />
          Cómo llegar
        </a>
      )}
      {photo && (
        <Modal open={photoOpen} onClose={() => setPhotoOpen(false)} title="Foto de referencia">
          <img src={photo} alt="Foto de referencia del domicilio de entrega" className="w-full rounded-xl" />
          <a href={photo} target="_blank" rel="noreferrer" className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-brand-800 underline underline-offset-2">
            Abrir en tamaño completo
          </a>
        </Modal>
      )}
    </Card>
  )
}

function BackLink() {
  return (
    <Link to="/vendedor/pedidos" className={buttonClasses({ variant: 'ghost', className: '-ml-3 mb-3' })}>
      <ArrowLeft className="size-5" aria-hidden="true" />
      Pedidos
    </Link>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <dt className="text-stone-600">{label}</dt>
      <dd className="font-bold tabular-nums">{value}</dd>
    </div>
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
