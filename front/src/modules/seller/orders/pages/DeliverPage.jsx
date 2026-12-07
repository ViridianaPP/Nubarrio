import { ArrowLeft, Banknote, CircleCheckBig, CreditCard, KeyRound, QrCode, RotateCcw, ScanLine, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert, Button, Card, Input, OrderStatusBadge } from '../../../../shared/components'
import { buttonClasses } from '../../../../shared/components/styles'
import { Scanner } from '../../../../shared/components/Scanner'
import { useDocumentTitle } from '../../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../../shared/hooks/useOnlineStatus'
import { formatCurrency } from '../../../../shared/utils/format'
import { useSeller } from '../../hooks/sellerContext'
import { DeliveryTypeBadge } from '../components/OrderMeta'
import { StoreRequired } from '../components/StoreRequired'
import { confirmDelivery, previewDelivery } from '../services/storeOrderService'
import { refreshInbox } from '../store/sellerOrdersStore'
import {
  BACKUP_CODE_LENGTH,
  deliveryErrorInfo,
  formatBackupCode,
  normalizeBackupCode,
  toDeliveryCode,
  validateBackupCode,
} from '../utils/deliveryCode'
import { amountToCollect } from '../utils/stages'

export default function DeliverPage() {
  useDocumentTitle('Validar entrega')
  return (
    <StoreRequired>
      <Deliver />
    </StoreRequired>
  )
}

/**
 * Validar una entrega: leer el QR del cliente (o capturar su código de respaldo), revisar el resumen
 * y confirmar. Todo lo valida el servidor; sin conexión no se puede.
 */
function Deliver() {
  const online = useOnlineStatus()
  const { canWrite } = useSeller()
  const [params] = useSearchParams()
  const expectedId = Number(params.get('pedido')) || null

  // idle → checking → preview → confirming → done
  const [state, setState] = useState({ phase: 'idle', code: null, order: null, error: null })
  const [scannerOpen, setScannerOpen] = useState(() => online && canWrite)
  const [useBackup, setUseBackup] = useState(false)

  const blocked = !online || !canWrite

  const check = async (code) => {
    setScannerOpen(false)
    setState({ phase: 'checking', code, order: null, error: null })
    try {
      const order = await previewDelivery(code)
      setState({ phase: 'preview', code, order, error: null })
    } catch (error) {
      setState({ phase: 'idle', code, order: null, error })
    }
  }

  const confirm = async () => {
    setState((current) => ({ ...current, phase: 'confirming', error: null }))
    try {
      const { data } = await confirmDelivery(state.code)
      setState((current) => ({ ...current, phase: 'done', order: data ?? current.order }))
      refreshInbox()
    } catch (error) {
      setState((current) => ({ ...current, phase: 'preview', error }))
    }
  }

  const restart = (openScanner = true) => {
    setState({ phase: 'idle', code: null, order: null, error: null })
    if (openScanner && !blocked && !useBackup) setScannerOpen(true)
  }

  return (
    <>
      <Link to={expectedId ? `/vendedor/pedidos/${expectedId}` : '/vendedor/pedidos'} className={buttonClasses({ variant: 'ghost', className: '-ml-3 mb-3' })}>
        <ArrowLeft className="size-5" aria-hidden="true" />
        {expectedId ? `Pedido #${expectedId}` : 'Pedidos'}
      </Link>
      <header className="mb-6">
        <p className="mb-1 text-sm font-bold tracking-wide text-accent-700 uppercase">Entrega</p>
        <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">Validar entrega</h1>
        <p className="mt-1.5 max-w-2xl text-stone-600">
          {expectedId ? `Entregando el pedido #${expectedId}. ` : ''}Escanea el QR que te muestra el cliente o captura su código de
          respaldo de {BACKUP_CODE_LENGTH} caracteres.
        </p>
      </header>

      <div className="mx-auto max-w-xl space-y-4">
        {!online && (
          <Alert tone="warning" title="Necesitas internet para validar una entrega">
            La valida el servidor para que un mismo código no se use dos veces. Cuando vuelva la conexión podrás continuar.
          </Alert>
        )}
        {online && !canWrite && (
          <Alert tone="error" title="Tu tienda está suspendida">
            Mientras esté suspendida no puedes entregar pedidos.
          </Alert>
        )}

        {state.phase === 'done' ? (
          <DoneCard order={state.order} onNext={() => restart(true)} />
        ) : state.phase === 'preview' || state.phase === 'confirming' ? (
          <PreviewCard
            order={state.order}
            expectedId={expectedId}
            error={state.error}
            confirming={state.phase === 'confirming'}
            blocked={blocked}
            onConfirm={confirm}
            onCancel={() => restart(false)}
          />
        ) : (
          <>
            {state.error && <ErrorPanel error={state.error} onRetry={() => check(state.code)} />}
            <Card className="p-5 sm:p-6">
              {useBackup ? (
                <BackupCodeForm
                  checking={state.phase === 'checking'}
                  disabled={blocked}
                  onSubmit={(backupCode) => check({ backupCode })}
                  onUseScanner={() => {
                    setUseBackup(false)
                    if (!blocked) setScannerOpen(true)
                  }}
                />
              ) : (
                <div className="flex flex-col items-center text-center">
                  <span className="mb-4 flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                    <QrCode className="size-8" aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-extrabold text-stone-900">Escanea el QR del cliente</h2>
                  <p className="mt-1 text-sm text-stone-600">Lo encuentra en "Mis pedidos" de su app, aun sin internet.</p>
                  <Button
                    size="lg"
                    icon={ScanLine}
                    block
                    className="mt-5"
                    loading={state.phase === 'checking'}
                    disabled={blocked}
                    onClick={() => setScannerOpen(true)}
                  >
                    {state.phase === 'checking' ? 'Validando código…' : 'Escanear QR'}
                  </Button>
                  <Button variant="ghost" icon={KeyRound} block className="mt-2" onClick={() => setUseBackup(true)}>
                    Usar código de respaldo
                  </Button>
                </div>
              )}
            </Card>
            {!online && (
              <p className="flex items-center justify-center gap-2 text-sm text-stone-500">
                <WifiOff className="size-4" aria-hidden="true" />
                Sin conexión
              </p>
            )}
          </>
        )}
      </div>

      <Scanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetect={(raw) => check(toDeliveryCode(raw))}
        mode="qr"
        title="Escanear QR del pedido"
        description="Apunta la cámara al código QR que te muestra el cliente."
        manualLabel="Código del QR o de respaldo"
        manualPlaceholder={`Ej. ABCD-2345`}
      />
    </>
  )
}

function BackupCodeForm({ checking, disabled, onSubmit, onUseScanner }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState(null)

  const submit = (event) => {
    event.preventDefault()
    const message = validateBackupCode(value)
    if (message) {
      setError(message)
      return
    }
    onSubmit(normalizeBackupCode(value))
  }

  return (
    <form onSubmit={submit} noValidate>
      <h2 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
        <KeyRound className="size-5 text-brand-700" aria-hidden="true" />
        Código de respaldo
      </h2>
      <p className="mt-1 mb-4 text-sm text-stone-600">
        Pídeselo al cliente si no se puede leer el QR. No importa si lo escribe con minúsculas, espacios o guiones.
      </p>
      <Input
        label="Código de respaldo"
        name="backupCode"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        inputMode="text"
        placeholder="ABCD-2345"
        className="[&_input]:text-center [&_input]:font-mono [&_input]:text-2xl [&_input]:tracking-[0.2em] [&_input]:uppercase"
        value={value}
        onChange={(event) => {
          setValue(event.target.value)
          if (error) setError(null)
        }}
        error={error}
        hint={value ? `Se buscará: ${formatBackupCode(value)}` : undefined}
        maxLength={20}
        autoFocus
      />
      <Button type="submit" size="lg" block className="mt-4" loading={checking} disabled={disabled}>
        Buscar pedido
      </Button>
      <Button variant="ghost" icon={ScanLine} block className="mt-2" onClick={onUseScanner}>
        Mejor escanear el QR
      </Button>
    </form>
  )
}

function ErrorPanel({ error, onRetry }) {
  const info = deliveryErrorInfo(error)
  return (
    <Alert tone={error?.offline ? 'warning' : 'error'} title={info.title}>
      {info.message}
      {error?.offline && (
        <button type="button" onClick={onRetry} className="ml-1 cursor-pointer font-bold underline underline-offset-2">
          Reintentar
        </button>
      )}
    </Alert>
  )
}

function PreviewCard({ order, expectedId, error, confirming, blocked, onConfirm, onCancel }) {
  const collect = amountToCollect(order)
  const mismatch = expectedId && expectedId !== order.id
  return (
    <>
      {error && <ErrorPanel error={error} onRetry={onConfirm} />}
      {mismatch && (
        <Alert tone="warning" title={`Este código es del pedido #${order.id}`}>
          Llegaste desde el pedido #{expectedId}. Revisa que estés entregando el pedido correcto.
        </Alert>
      )}
      <Card className="overflow-hidden">
        <div className="bg-brand-700 px-5 py-4 text-white sm:px-6">
          <p className="text-sm font-semibold text-brand-100">Código válido</p>
          <h2 className="text-2xl font-black">Pedido #{order.id}</h2>
          <p className="font-semibold">{order.customerName || 'Cliente'}</p>
        </div>
        <div className="p-5 sm:p-6">
          <div className="mb-4 flex flex-wrap gap-2">
            <OrderStatusBadge status={order.status} />
            <DeliveryTypeBadge type={order.deliveryType} />
          </div>
          <ul className="divide-y divide-stone-100">
            {order.items.map((item) => (
              <li key={item.id ?? item.productId} className="flex justify-between gap-3 py-2">
                <span>
                  <strong className="font-black tabular-nums">{item.quantity}×</strong> {item.productName}
                </span>
                <span className="font-bold whitespace-nowrap tabular-nums">{formatCurrency(item.subtotal)}</span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex items-baseline justify-between border-t border-stone-100 pt-3">
            <span className="font-extrabold">Total</span>
            <span className="text-2xl font-black tabular-nums">{formatCurrency(order.total)}</span>
          </div>

          {collect !== null ? (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-amber-300 ring-inset">
              <Banknote className="size-8 shrink-0 text-amber-700" aria-hidden="true" />
              <p className="text-amber-950">
                <span className="block text-sm font-semibold">Pago en efectivo</span>
                <strong className="text-2xl font-black">Cobrar {formatCurrency(collect)}</strong>
              </p>
            </div>
          ) : (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-emerald-50 p-4 ring-1 ring-emerald-200 ring-inset">
              <CreditCard className="size-7 shrink-0 text-emerald-700" aria-hidden="true" />
              <p className="font-bold text-emerald-900">Ya está pagado. No cobres nada.</p>
            </div>
          )}

          <Button size="lg" icon={CircleCheckBig} block className="mt-5" loading={confirming} disabled={blocked} onClick={onConfirm}>
            Confirmar entrega
          </Button>
          <Button variant="ghost" icon={RotateCcw} block className="mt-2" disabled={confirming} onClick={onCancel}>
            No es este pedido
          </Button>
        </div>
      </Card>
    </>
  )
}

function DoneCard({ order, onNext }) {
  const collect = order.paymentMethod === 'CASH' ? order.total : null
  return (
    <Card className="p-6 text-center" role="status">
      <span className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
        <CircleCheckBig className="size-9" aria-hidden="true" />
      </span>
      <h2 className="text-2xl font-black text-stone-900">Pedido #{order.id} entregado</h2>
      <p className="mt-1 text-stone-600">
        {order.customerName ? `${order.customerName} ya tiene su pedido.` : 'El pedido quedó como entregado.'}
        {collect !== null && ` Recuerda que debiste cobrar ${formatCurrency(collect)} en efectivo.`}
      </p>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
        <Button size="lg" icon={ScanLine} onClick={onNext}>
          Entregar otro
        </Button>
        <Link to={`/vendedor/pedidos/${order.id}`} className={buttonClasses({ variant: 'secondary', size: 'lg' })}>
          Ver pedido
        </Link>
      </div>
    </Card>
  )
}
