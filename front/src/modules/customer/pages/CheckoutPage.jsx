import { ArrowLeft, Banknote, Bike, CreditCard, LocateFixed, MapPin, ShoppingBag, ShoppingCart } from 'lucide-react'
import { lazy, Suspense, useCallback, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { AddressLookupStatus, Alert, Button, Card, EmptyState, Field, Input, LoadingScreen, PageHeader, Skeleton } from '../../../shared/components'
import { buttonClasses, controlClasses } from '../../../shared/components/styles'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { useReverseGeocode } from '../../../shared/hooks/useReverseGeocode'
import { cn } from '../../../shared/utils/cn'
import { formatCurrency } from '../../../shared/utils/format'
import { notifyError } from '../../../shared/utils/notify'
import { OUTBOX_STATUS, discardEntry, useOutbox } from '../../../shared/sync'
import { PHONE_REGEX } from '../../../shared/utils/validators'
import { selectUser, useSessionStore } from '../../auth'
import { cartSubtotal, selectCart, useCartStore } from '../cart/cartStore'
import { CartItemRow } from '../components/CartItemRow'
import { OptionCard } from '../components/OptionCard'
import { OfflineOrderSaved } from '../components/OfflineOrderSaved'
import { OrderSuccess } from '../components/OrderSuccess'
import { ReferencePhotoInput } from '../components/ReferencePhotoInput'
import { StockIssuesPanel } from '../components/StockIssuesPanel'
import { StoreLogo } from '../components/StoreLogo'
import { useCartHydration } from '../hooks/useCart'
import { getStore } from '../services/catalogService'
import { createOrder, getMyOrderQr, uploadReferencePhoto } from '../services/orderService'
import { ORDER_OPERATION, saveOfflineOrder } from '../sync/orderSync'
import { getCurrentPosition } from '../utils/geo'
import { ORDER_STATUS } from '../../../shared/utils/orders'

const DeliveryMap = lazy(() => import('../components/DeliveryMap'))

export default function CheckoutPage() {
  useDocumentTitle('Confirmar pedido')
  const { storeId } = useParams()
  const navigate = useNavigate()
  const user = useSessionStore(selectUser)
  const online = useOnlineStatus()
  const hydrated = useCartHydration()
  const cart = useCartStore(selectCart(storeId))
  const ensureCheckoutId = useCartStore((state) => state.ensureCheckoutId)
  const markAttempted = useCartStore((state) => state.markAttempted)
  const renewCheckoutId = useCartStore((state) => state.renewCheckoutId)
  const applyStockIssues = useCartStore((state) => state.applyStockIssues)
  const clearCart = useCartStore((state) => state.clearCart)

  // Datos frescos de la tienda (modalidades y costo de envío); sin conexión se usa lo guardado en el carrito.
  const storeParams = useMemo(() => ({ storeId }), [storeId])
  const { data: freshStore, error: storeError } = useQuery(getStore, storeParams)
  const store = freshStore ?? cart?.store ?? null

  const [values, setValues] = useState({
    deliveryType: '',
    paymentMethod: 'CASH',
    contactPhone: user?.phone ?? '',
    deliveryAddress: '',
    deliveryNotes: '',
    deliveryReferencePhotoUrl: null,
  })
  const [location, setLocation] = useState(null)
  const [focusKey, setFocusKey] = useState(0)
  const [locating, setLocating] = useState(false)
  const [errors, setErrors] = useState({})
  const [photoUploading, setPhotoUploading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [rejected, setRejected] = useState(null)
  const [confirmed, setConfirmed] = useState(null)
  const [savedOffline, setSavedOffline] = useState(null)
  const [photoFile, setPhotoFile] = useState(null)

  // Pedidos de esta tienda hechos sin conexión que aún no se envían (o que la tienda rechazó).
  const { entries: outboxOrders } = useOutbox({ userId: user?.id ?? null, types: [ORDER_OPERATION] })
  const storeOutbox = outboxOrders.filter((entry) => String(entry.storeId) === String(storeId))
  const pendingEntry = storeOutbox.find((entry) => entry.status !== OUTBOX_STATUS.REJECTED)
  const rejectedEntry = storeOutbox.findLast((entry) => entry.status === OUTBOX_STATUS.REJECTED)
  // El pago en línea necesita conexión: sin ella el pedido solo puede ser en efectivo.
  const paymentMethod = online ? values.paymentMethod : 'CASH'

  const modes = useMemo(
    () => ({ pickup: Boolean(store?.pickupEnabled), delivery: Boolean(store?.deliveryEnabled) }),
    [store],
  )
  // Si solo hay una modalidad, queda elegida; si la elegida dejó de estar disponible, se descarta.
  const deliveryType =
    values.deliveryType && modes[values.deliveryType === 'PICKUP' ? 'pickup' : 'delivery']
      ? values.deliveryType
      : modes.pickup && !modes.delivery
        ? 'PICKUP'
        : modes.delivery && !modes.pickup
          ? 'DELIVERY'
          : ''
  const isDelivery = deliveryType === 'DELIVERY'

  const setField = useCallback((name, value) => {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => {
      if (!current[name]) return current
      const next = { ...current }
      delete next[name]
      return next
    })
  }, [])

  const setDeliveryAddress = useCallback((text) => setField('deliveryAddress', text), [setField])
  const geocoder = useReverseGeocode({ value: values.deliveryAddress, onChange: setDeliveryAddress })
  const { lookup: lookupAddress } = geocoder

  const changeLocation = useCallback(
    (point, { immediate = false } = {}) => {
      setLocation(point)
      setErrors((current) => (current.location ? { ...current, location: undefined } : current))
      lookupAddress(point, { immediate })
    },
    [lookupAddress],
  )

  const locateMe = async () => {
    setLocating(true)
    try {
      changeLocation(await getCurrentPosition(), { immediate: true })
      setFocusKey((key) => key + 1)
    } catch (geoError) {
      toast.error(geoError.message)
    } finally {
      setLocating(false)
    }
  }

  if (confirmed) return <OrderSuccess order={confirmed} />
  if (savedOffline) return <OfflineOrderSaved entry={savedOffline} />
  if (!hydrated) return <LoadingScreen label="Cargando tu carrito…" />

  if (!cart) {
    return (
      <Card>
        <EmptyState
          icon={ShoppingCart}
          title="No tienes productos de esta tienda"
          description="Agrega productos a tu carrito para hacer un pedido."
          action={
            <Link to={`/cliente/tiendas/${storeId}`} className={buttonClasses()}>
              Ver la tienda
            </Link>
          }
        />
      </Card>
    )
  }

  const subtotal = cartSubtotal(cart)
  const deliveryFee = isDelivery ? Number(store?.deliveryFee ?? 0) : 0
  const total = subtotal + deliveryFee
  const noModes = store && !modes.pickup && !modes.delivery
  const storeUnavailable = storeError && !storeError.offline

  const validate = () => {
    const found = {}
    if (!deliveryType) found.deliveryType = 'Elige cómo quieres recibir tu pedido'
    if (!PHONE_REGEX.test(values.contactPhone.trim()) || !values.contactPhone.trim()) {
      found.contactPhone = 'Escribe un teléfono de 10 dígitos'
    }
    if (isDelivery) {
      if (!location) found.location = 'Marca en el mapa dónde entregamos (o usa tu ubicación)'
      if (!values.deliveryAddress.trim()) found.deliveryAddress = 'Escribe la dirección de entrega'
      else if (values.deliveryAddress.trim().length > 255) found.deliveryAddress = 'La dirección no debe exceder 255 caracteres'
    }
    if (values.deliveryNotes.length > 500) found.deliveryNotes = 'Las indicaciones no deben exceder 500 caracteres'
    return found
  }

  const submit = async (event) => {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length > 0) {
      const [first] = Object.keys(found)
      requestAnimationFrame(() =>
        document.querySelector(first === 'location' ? '#ubicacion' : `[name="${first}"]`)?.focus(),
      )
      return
    }

    const clientOrderId = ensureCheckoutId(cart.storeId)
    markAttempted(cart.storeId)
    setSubmitting(true)
    setRejected(null)
    const payload = {
      clientOrderId,
      storeId: Number(cart.storeId),
      items: cart.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
      paymentMethod,
      deliveryType,
      contactPhone: values.contactPhone.trim(),
      deliveryNotes: values.deliveryNotes.trim() || null,
      ...(isDelivery && {
        deliveryLatitude: location.lat,
        deliveryLongitude: location.lng,
        deliveryAddress: values.deliveryAddress.trim(),
        deliveryReferencePhotoUrl: values.deliveryReferencePhotoUrl,
      }),
    }
    const photo = isDelivery && !values.deliveryReferencePhotoUrl ? photoFile : null
    // Sin conexión (o si se cae al enviar), un pedido en efectivo se guarda en el dispositivo.
    const saveForLater = async () => {
      const entry = await saveOfflineOrder({ payload, cart, store, total, photo, userId: user.id })
      setSavedOffline(entry)
      window.scrollTo({ top: 0 })
    }
    try {
      if (!online) {
        await saveForLater()
        return
      }
      // La foto elegida sin conexión se sube ahora, antes del pedido.
      if (photo) payload.deliveryReferencePhotoUrl = await uploadReferencePhoto(photo)
      const { data: order } = await createOrder(payload)

      if (order.status === ORDER_STATUS.REJECTED) {
        // Ese identificador ya quedó usado por el pedido rechazado: el siguiente intento lleva uno nuevo.
        renewCheckoutId(cart.storeId)
        setRejected(order)
        window.scrollTo({ top: 0, behavior: 'smooth' })
        return
      }

      clearCart(cart.storeId)
      if (order.status === ORDER_STATUS.PENDING_CONFIRMATION) {
        toast.success('Pedido registrado', { description: 'Completa el pago para confirmarlo.' })
        navigate(`/cliente/pedidos/${order.id}/pagar`, { replace: true })
        return
      }
      // Guarda el QR de inmediato para poder mostrarlo aunque no haya datos al llegar a la tienda.
      getMyOrderQr({ orderId: order.id }).catch(() => {})
      setConfirmed(order)
      window.scrollTo({ top: 0 })
    } catch (submitError) {
      if (submitError.offline && paymentMethod === 'CASH') {
        await saveForLater().catch(notifyError)
        return
      }
      if (submitError.fieldErrors && Object.keys(submitError.fieldErrors).length) setErrors(submitError.fieldErrors)
      notifyError(submitError)
    } finally {
      setSubmitting(false)
    }
  }

  // Rechazo de un pedido hecho sin conexión: el detalle viene en la entrada de la outbox.
  const shownRejection = rejected ?? (rejectedEntry?.result?.order ? { ...rejectedEntry.result.order, entryId: rejectedEntry.id } : null)

  const adjustCart = () => {
    const removed = applyStockIssues(cart.storeId, shownRejection.stockIssues ?? [])
    if (shownRejection.entryId) discardEntry(shownRejection.entryId)
    setRejected(null)
    toast.success('Carrito ajustado', {
      description:
        removed > 0
          ? `Quitamos ${removed} ${removed === 1 ? 'producto agotado' : 'productos agotados'}. Revisa y confirma de nuevo.`
          : 'Revisa las cantidades y confirma de nuevo.',
    })
  }

  return (
    <>
      <Link to={`/cliente/tiendas/${storeId}`} className={buttonClasses({ variant: 'ghost', className: '-ml-3 mb-3' })}>
        <ArrowLeft className="size-5" aria-hidden="true" />
        Seguir comprando
      </Link>
      <PageHeader eyebrow="Último paso" title="Confirmar pedido" />

      {shownRejection && (
        <div className="mb-6">
          <StockIssuesPanel
            issues={shownRejection.stockIssues ?? []}
            reason={shownRejection.statusReason}
            onAdjust={adjustCart}
          />
        </div>
      )}

      <form noValidate onSubmit={submit} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="space-y-6">
          <Section number={1} title="¿Cómo lo quieres recibir?">
            {!store ? (
              <Skeleton className="h-20 w-full" />
            ) : noModes ? (
              <Alert tone="warning">Esta tienda no está recibiendo pedidos por ahora.</Alert>
            ) : (
              <fieldset aria-describedby={errors.deliveryType ? 'deliveryType-error' : undefined}>
                <legend className="sr-only">Modalidad de entrega</legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {modes.pickup && (
                    <OptionCard
                      name="deliveryType"
                      value="PICKUP"
                      checked={deliveryType === 'PICKUP'}
                      onChange={(value) => setField('deliveryType', value)}
                      icon={ShoppingBag}
                      title="Recoger en tienda"
                      description={store.address || 'Pasa por tu pedido a la tienda.'}
                      aside="Gratis"
                    />
                  )}
                  {modes.delivery && (
                    <OptionCard
                      name="deliveryType"
                      value="DELIVERY"
                      checked={deliveryType === 'DELIVERY'}
                      onChange={(value) => setField('deliveryType', value)}
                      icon={Bike}
                      title="A domicilio"
                      description="Te lo llevan a tu casa."
                      aside={Number(store.deliveryFee) > 0 ? formatCurrency(store.deliveryFee) : 'Gratis'}
                    />
                  )}
                </div>
                {errors.deliveryType && (
                  <p id="deliveryType-error" className="mt-2 text-sm font-medium text-red-700">
                    {errors.deliveryType}
                  </p>
                )}
              </fieldset>
            )}
          </Section>

          {isDelivery && (
            <Section number={2} title="¿A dónde lo llevamos?">
              <div className="space-y-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-stone-600">
                    Toca el mapa o arrastra el marcador hasta tu puerta.
                  </p>
                  <Button variant="secondary" icon={LocateFixed} loading={locating} onClick={locateMe}>
                    Usar mi ubicación
                  </Button>
                </div>
                <div
                  id="ubicacion"
                  tabIndex={-1}
                  className={cn('rounded-2xl focus:outline-none', errors.location && 'ring-2 ring-red-600 ring-offset-2')}
                >
                  {online ? (
                    <Suspense fallback={<Skeleton className="h-72 w-full sm:h-80" />}>
                      <DeliveryMap value={location} onChange={changeLocation} store={store} focusKey={focusKey} />
                    </Suspense>
                  ) : (
                    <div className="flex h-40 flex-col items-center justify-center gap-2 rounded-2xl bg-stone-100 px-4 text-center text-sm text-stone-600">
                      <MapPin className="size-6" aria-hidden="true" />
                      El mapa necesita internet. Toca «Usar mi ubicación» para marcar dónde entregamos.
                    </div>
                  )}
                </div>
                {location ? (
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-800" aria-live="polite">
                    <MapPin className="size-4" aria-hidden="true" />
                    Punto marcado ({location.lat.toFixed(5)}, {location.lng.toFixed(5)})
                  </p>
                ) : (
                  errors.location && (
                    <p className="text-sm font-medium text-red-700" role="alert">
                      {errors.location}
                    </p>
                  )
                )}
                <Input
                  name="deliveryAddress"
                  label="Dirección"
                  required
                  autoComplete="street-address"
                  placeholder="Calle, número, colonia"
                  value={values.deliveryAddress}
                  onChange={(event) => setField('deliveryAddress', event.target.value)}
                  error={errors.deliveryAddress}
                  maxLength={255}
                />
                <AddressLookupStatus
                  loading={geocoder.loading}
                  suggestion={geocoder.suggestion}
                  onApply={geocoder.applySuggestion}
                  autofilled={geocoder.autofilled}
                />
                <ReferencePhotoInput
                  value={values.deliveryReferencePhotoUrl}
                  file={photoFile}
                  onChange={(url) => setField('deliveryReferencePhotoUrl', url)}
                  onFileChange={setPhotoFile}
                  onUploadingChange={setPhotoUploading}
                  deferUpload={!online}
                />
              </div>
            </Section>
          )}

          <Section number={isDelivery ? 3 : 2} title="Datos de contacto">
            <div className="space-y-4">
              <Input
                name="contactPhone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                label="Teléfono"
                required
                hint="La tienda te llamará si hay algún detalle con tu pedido."
                value={values.contactPhone}
                onChange={(event) => setField('contactPhone', event.target.value.replace(/\D/g, '').slice(0, 10))}
                error={errors.contactPhone}
              />
              <Field
                id="deliveryNotes"
                label={isDelivery ? 'Indicaciones para la entrega' : 'Notas para la tienda'}
                hint="Opcional. Ej.: portón verde, tocar el timbre."
                error={errors.deliveryNotes}
              >
                <textarea
                  id="deliveryNotes"
                  name="deliveryNotes"
                  rows={3}
                  maxLength={500}
                  value={values.deliveryNotes}
                  onChange={(event) => setField('deliveryNotes', event.target.value)}
                  aria-describedby="deliveryNotes-hint"
                  className={cn(controlClasses(errors.deliveryNotes), 'py-2.5')}
                />
              </Field>
            </div>
          </Section>

          <Section number={isDelivery ? 4 : 3} title="¿Cómo vas a pagar?">
            <fieldset>
              <legend className="sr-only">Método de pago</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <OptionCard
                  name="paymentMethod"
                  value="CASH"
                  checked={paymentMethod === 'CASH'}
                  onChange={(value) => setField('paymentMethod', value)}
                  icon={Banknote}
                  title="Efectivo"
                  description={isDelivery ? 'Pagas al recibir tu pedido.' : 'Pagas al recoger en la tienda.'}
                />
                <OptionCard
                  name="paymentMethod"
                  value="ONLINE"
                  checked={paymentMethod === 'ONLINE'}
                  onChange={(value) => setField('paymentMethod', value)}
                  icon={CreditCard}
                  title="Pago en línea"
                  description={online ? 'Con tarjeta, en el siguiente paso.' : 'Necesita internet. Sin conexión solo puedes pagar en efectivo.'}
                  disabled={!online}
                />
              </div>
            </fieldset>
          </Section>
        </div>

        <aside className="lg:sticky lg:top-10">
          <Card>
            <div className="flex items-center gap-3 border-b border-stone-100 px-5 py-4">
              <StoreLogo store={store ?? cart.store} size="sm" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-stone-500">Tu pedido en</p>
                <h2 className="truncate font-extrabold text-stone-900">{store?.name ?? cart.store?.name}</h2>
              </div>
            </div>
            <ul className="max-h-72 divide-y divide-stone-100 overflow-y-auto px-5">
              {cart.items.map((item) => (
                <CartItemRow key={item.productId} item={item} readOnly />
              ))}
            </ul>
            <div className="px-5 pb-1">
              <Link to="/cliente/carrito" className="text-sm font-bold text-brand-800 underline underline-offset-2">
                Editar carrito
              </Link>
            </div>
            <dl className="space-y-1.5 border-t border-stone-100 px-5 py-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-stone-600">Subtotal</dt>
                <dd className="font-bold tabular-nums">{formatCurrency(subtotal)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Envío</dt>
                <dd className="font-bold tabular-nums">
                  {isDelivery ? (deliveryFee > 0 ? formatCurrency(deliveryFee) : 'Gratis') : '—'}
                </dd>
              </div>
              <div className="flex items-baseline justify-between border-t border-stone-100 pt-2">
                <dt className="font-extrabold text-stone-900">Total</dt>
                <dd className="text-2xl font-black text-stone-900 tabular-nums">{formatCurrency(total)}</dd>
              </div>
            </dl>
            <div className="space-y-3 border-t border-stone-100 px-5 py-4">
              {pendingEntry ? (
                <Alert tone="warning" title="Ya tienes un pedido pendiente de sincronización">
                  Tu pedido de esta tienda hecho sin conexión se enviará al volver el internet.{' '}
                  <Link to="/cliente/pedidos" className="font-bold underline underline-offset-2">
                    Ver mis pedidos
                  </Link>
                </Alert>
              ) : (
                !online && (
                  <Alert tone="warning" title="Sin conexión">
                    Guardaremos tu pedido en este dispositivo y se enviará solo al volver el internet. No estará
                    confirmado ni aparta los productos hasta que la tienda lo reciba. Solo pago en efectivo.
                  </Alert>
                )
              )}
              {storeUnavailable && (
                <Alert tone="error" title="Tienda no disponible">
                  {storeError.message}
                </Alert>
              )}
              <Button
                type="submit"
                size="lg"
                block
                loading={submitting}
                disabled={Boolean(pendingEntry) || photoUploading || noModes || storeUnavailable || !store}
              >
                {!online
                  ? `Enviar pedido sin conexión · ${formatCurrency(total)}`
                  : photoUploading
                    ? 'Subiendo foto…'
                    : paymentMethod === 'ONLINE'
                      ? `Continuar al pago · ${formatCurrency(total)}`
                      : `Confirmar pedido · ${formatCurrency(total)}`}
              </Button>
              <p className="text-center text-xs text-stone-500">
                La tienda confirma precios y disponibilidad al recibir tu pedido.
              </p>
            </div>
          </Card>
        </aside>
      </form>
    </>
  )
}

function Section({ number, title, children }) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-3 text-lg font-extrabold text-stone-900">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-700 text-sm font-black text-white">
          {number}
        </span>
        {title}
      </h2>
      {children}
    </Card>
  )
}
