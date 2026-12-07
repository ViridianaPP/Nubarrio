import { ArrowLeft, CircleCheckBig, CloudOff, QrCode, Sun } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { Card, EmptyState, ErrorState, LoadingScreen } from '../../../shared/components'
import { buttonClasses } from '../../../shared/components/styles'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useQuery } from '../../../shared/hooks/useQuery'
import { formatCurrency } from '../../../shared/utils/format'
import { OrderStatusBadge } from '../components/OrderBadges'
import { QrImage } from '../components/QrImage'
import { useAutoRefresh } from '../hooks/useAutoRefresh'
import { useWakeLock } from '../hooks/useWakeLock'
import { getMyOrder, getMyOrderQr } from '../services/orderService'
import { DELIVERY_TYPE_LABELS, ORDER_STATUS_LABELS } from '../utils/orderLabels'

/** "AB3D7KQZ" -> "AB3D 7KQZ" */
const groupCode = (code = '') => code.replace(/(.{4})(?=.)/g, '$1 ')

/**
 * QR para enseñar en la tienda o al repartidor: grande, en blanco y negro, con el código de respaldo
 * legible. Funciona sin conexión con lo guardado en el dispositivo.
 */
export default function OrderQrPage() {
  const { orderId } = useParams()
  useDocumentTitle(`QR del pedido #${orderId}`)
  useWakeLock()
  const params = useMemo(() => ({ orderId }), [orderId])
  const { data: order, reload: reloadOrder } = useQuery(getMyOrder, params)
  const { data: qr, error, reload } = useQuery(getMyOrderQr, params)
  // Si la tienda escanea el código, la pantalla se actualiza sola.
  useAutoRefresh(reloadOrder, { intervalMs: 15000, enabled: Boolean(order && !order.fromCache && !order.deliveredAt) })

  const backLink = (
    <Link to={`/cliente/pedidos/${orderId}`} className={buttonClasses({ variant: 'ghost', className: '-ml-3 mb-3' })}>
      <ArrowLeft className="size-5" aria-hidden="true" />
      Detalle del pedido
    </Link>
  )

  if (order?.status === 'DELIVERED') {
    return (
      <>
        {backLink}
        <Card>
          <EmptyState
            icon={CircleCheckBig}
            title="¡Pedido entregado!"
            description="Este código ya se usó. Gracias por comprar en tu barrio."
          />
        </Card>
      </>
    )
  }

  if (error && !qr) {
    return (
      <>
        {backLink}
        <Card>
          {error.offline ? (
            <ErrorState error={error} onRetry={reload} />
          ) : (
            <EmptyState
              icon={QrCode}
              title="Código QR no disponible"
              description={
                error.status === 409
                  ? error.message
                  : order
                    ? `El pedido está “${ORDER_STATUS_LABELS[order.status] ?? order.status}”.`
                    : error.message
              }
            />
          )}
        </Card>
      </>
    )
  }

  if (!qr) return <LoadingScreen label="Preparando tu código…" />

  return (
    <>
      {backLink}
      <section
        aria-labelledby="qr-title"
        className="mx-auto max-w-md overflow-hidden rounded-3xl bg-white text-center text-black shadow-pop ring-1 ring-stone-900/10"
      >
        <div className="bg-brand-900 px-5 py-4 text-white">
          <p className="text-sm font-bold text-brand-100">{order?.storeName ?? 'Tu pedido'}</p>
          <h1 id="qr-title" className="text-2xl font-black">
            Pedido #{orderId}
          </h1>
          {order && (
            <p className="mt-1 text-sm text-brand-100">
              {DELIVERY_TYPE_LABELS[order.deliveryType]} · {formatCurrency(order.total)}
            </p>
          )}
        </div>
        <div className="px-5 pt-5 pb-6">
          <QrImage
            value={qr.qrToken}
            label={`Código QR del pedido ${orderId}`}
            className="mx-auto w-full max-w-[min(80vw,22rem)]"
          />
          <p className="mt-4 text-sm font-bold text-stone-700">Código de respaldo</p>
          <p
            className="mt-1 font-mono text-4xl font-black tracking-[0.15em] text-black sm:text-5xl"
            aria-label={`Código de respaldo: ${qr.backupCode.split('').join(' ')}`}
          >
            {groupCode(qr.backupCode)}
          </p>
          <p className="mt-3 text-sm text-stone-700">
            Muestra esta pantalla en la tienda o a quien te entregue. Si no pueden escanear, díctales el código.
          </p>
          {order && (
            <div className="mt-3 flex justify-center">
              <OrderStatusBadge status={order.status} />
            </div>
          )}
        </div>
        <div className="flex items-center justify-center gap-2 border-t border-stone-200 bg-stone-50 px-4 py-3 text-xs font-semibold text-stone-700">
          {qr.fromCache ? (
            <>
              <CloudOff className="size-4" aria-hidden="true" />
              Sin conexión: mostrando el código guardado en tu teléfono.
            </>
          ) : (
            <>
              <Sun className="size-4" aria-hidden="true" />
              Sube el brillo de tu pantalla para escanear más rápido.
            </>
          )}
        </div>
      </section>
    </>
  )
}
