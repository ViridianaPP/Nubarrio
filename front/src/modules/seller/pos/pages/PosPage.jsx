import { Ban, PackagePlus, ReceiptText, Wifi, WifiOff } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { EmptyState, Skeleton, buttonClasses } from '../../../../shared/components'
import { isOnlineNow } from '../../../../shared/api'
import { useDocumentTitle } from '../../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../../shared/hooks/useOnlineStatus'
import { cn } from '../../../../shared/utils/cn'
import { formatCurrency } from '../../../../shared/utils/format'
import { notifyError } from '../../../../shared/utils/notify'
import { CacheNotice } from '../../components/CacheNotice'
import { StoreGate } from '../../components/StoreGate'
import { useSeller } from '../../hooks/sellerContext'
import { useProductsSync } from '../../hooks/useProductsSync'
import { syncProducts } from '../../services/productCache'
import { lookupByBarcode } from '../../services/productLookup'
import { CartPanel } from '../components/CartPanel'
import { PaymentModal } from '../components/PaymentModal'
import { ProductSearch } from '../components/ProductSearch'
import { QuickProducts } from '../components/QuickProducts'
import { ReceiptModal } from '../components/ReceiptModal'
import { ScanModal } from '../components/ScanModal'
import { usePosCart } from '../hooks/posCartStore'
import { usePosProducts } from '../hooks/usePosProducts'
import { pruneSyncedSales, registerSale } from '../sync/sales'
import { scanFeedback } from '../utils/feedback'
import { lineCents } from '../utils/money'
import { findByCode } from '../utils/search'

export default function PosPage() {
  useDocumentTitle('Vender')
  return (
    <StoreGate>
      <PosGate />
    </StoreGate>
  )
}

function PosGate() {
  const { suspended } = useSeller()
  if (suspended) {
    return (
      <EmptyState
        icon={Ban}
        title="No puedes vender por ahora"
        description="Tu tienda está suspendida. Mientras lo esté no se pueden registrar ventas; comunícate con el administrador de Nubarrio."
      />
    )
  }
  return <PosView />
}

const isWide = () => typeof window !== 'undefined' && window.matchMedia?.('(min-width: 768px)').matches

function PosView() {
  const { userId, store } = useSeller()
  const online = useOnlineStatus()
  const { products, byId, stockOf } = usePosProducts(userId)
  const { syncedAt, syncing, refresh } = useProductsSync()
  const cart = usePosCart()
  const { ensureOwner } = cart
  const searchRef = useRef(null)
  const [scanOpen, setScanOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [receiptId, setReceiptId] = useState(null)
  const [rejection, setRejection] = useState(null)

  useEffect(() => {
    if (userId) {
      ensureOwner(userId)
      pruneSyncedSales(userId).catch(() => {})
    }
  }, [userId, ensureOwner])

  useEffect(() => {
    if (isWide()) searchRef.current?.focus()
  }, [])

  // Las líneas usan el precio y nombre vigentes de la copia local (los mismos que se cobrarán).
  const lines = cart.lines.map((line) => {
    const product = byId.get(line.productId)
    return product ? { ...line, name: product.name, barcode: product.barcode, price: Number(product.price) } : line
  })
  const issues = new Map()
  lines.forEach((line) => {
    const available = stockOf(byId.get(line.productId))
    if (line.quantity > available) issues.set(line.productId, available)
  })
  const totalCents = lines.reduce((sum, line) => sum + lineCents(line), 0)
  const units = lines.reduce((sum, line) => sum + line.quantity, 0)
  const blocked = online && issues.size > 0

  const addProduct = (product) => {
    setRejection(null)
    if (!cart.add(product)) {
      toast.error('Una venta puede tener máximo 100 productos distintos')
      scanFeedback(false)
      return false
    }
    scanFeedback(true)
    return true
  }

  /** Busca un código en la copia local y, si no está y hay conexión, en el servidor. */
  const resolveCode = async (code) => {
    let product = findByCode(products ?? [], code)
    if (!product && isOnlineNow()) {
      try {
        const found = await lookupByBarcode(code)
        if (found.product?.active && !found.product.deleted) product = found.product
      } catch {
        // Se trata como no encontrado.
      }
    }
    return product
  }

  const handleScan = async (code) => {
    const product = await resolveCode(code)
    if (!product) {
      scanFeedback(false)
      return { ok: false, label: 'No encontrado' }
    }
    const added = addProduct(product)
    return { ok: added, label: added ? `+1 ${product.name}` : 'Carrito lleno' }
  }

  const handleNotFound = async (term) => {
    const product = await resolveCode(term)
    if (product) {
      addProduct(product)
      return
    }
    scanFeedback(false)
    toast.error(`No encontramos «${term}»`, { description: 'Revisa el nombre o el código, o da de alta el producto.' })
  }

  const focusSearch = () => setTimeout(() => searchRef.current?.focus(), 60)

  const confirmSale = async (amountReceived) => {
    setSubmitting(true)
    try {
      const result = await registerSale({ lines, amountReceived, userId, storeId: store.id })
      if (result.status === 'rejected') {
        setPayOpen(false)
        setRejection(result.error || 'El servidor rechazó la venta.')
        toast.error('No se registró la venta', { description: result.error })
        syncProducts().catch(() => {})
        return
      }
      cart.clear()
      setRejection(null)
      setPayOpen(false)
      setReceiptId(result.entry.id)
    } catch (error) {
      notifyError(error, 'No pudimos guardar la venta')
    } finally {
      setSubmitting(false)
    }
  }

  const newSale = () => {
    setReceiptId(null)
    focusSearch()
  }

  return (
    <>
      <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">Vender</h1>
          <p className="truncate text-sm text-stone-500">{store.name}</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={cn(
              'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-bold',
              online ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200' : 'bg-stone-900 text-white',
            )}
          >
            {online ? <Wifi className="size-4" aria-hidden="true" /> : <WifiOff className="size-4 text-accent-300" aria-hidden="true" />}
            {online ? 'En línea' : 'Sin conexión'}
          </span>
          <Link to="/vendedor/ventas" className={buttonClasses({ variant: 'secondary' })}>
            <ReceiptText className="size-5" aria-hidden="true" />
            Ventas
          </Link>
        </div>
      </header>

      <CacheNotice syncedAt={syncedAt} syncing={syncing} onRefresh={() => refresh()} />

      <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_23rem] md:items-start">
        <div className="min-w-0 space-y-5">
          <ProductSearch
            inputRef={searchRef}
            products={products ?? []}
            stockOf={stockOf}
            onAdd={(product) => addProduct(product) && focusSearch()}
            onNotFound={handleNotFound}
            onScan={() => setScanOpen(true)}
          />
          {products === undefined ? (
            <div className="grid grid-cols-2 gap-2.5" aria-label="Cargando productos">
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} className="h-20" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <EmptyState
              icon={PackagePlus}
              title="No hay productos para vender"
              description={
                online
                  ? 'Da de alta tus productos (o actívalos) para poder venderlos.'
                  : 'Este dispositivo aún no tiene tus productos guardados. Conéctate una vez para descargarlos.'
              }
              action={
                <Link to="/vendedor/productos/nuevo" className={buttonClasses()}>
                  Agregar producto
                </Link>
              }
            />
          ) : (
            <QuickProducts products={products} byId={byId} stockOf={stockOf} onAdd={addProduct} />
          )}
        </div>

        <CartPanel
          className="min-h-80 md:sticky md:top-20 md:max-h-[calc(100dvh-7rem)] lg:top-6 lg:max-h-[calc(100dvh-3rem)]"
          lines={lines}
          issues={issues}
          online={online}
          blocked={blocked}
          totalCents={totalCents}
          units={units}
          onIncrement={cart.increment}
          onSetQuantity={cart.setQuantity}
          onRemove={cart.remove}
          onClear={cart.clear}
          onCharge={() => setPayOpen(true)}
          rejection={rejection}
          onDismissRejection={() => setRejection(null)}
        />
      </div>

      {lines.length > 0 && (
        <>
          <div className="h-20 md:hidden" aria-hidden="true" />
          <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-stone-900/5 bg-white/95 px-4 py-2.5 backdrop-blur md:hidden">
            <button
              type="button"
              onClick={() => setPayOpen(true)}
              disabled={blocked}
              className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl bg-brand-700 px-5 text-white shadow-sm disabled:cursor-not-allowed disabled:bg-brand-700/50"
            >
              <span className="text-base font-bold">
                Cobrar · {units} {units === 1 ? 'pieza' : 'piezas'}
              </span>
              <span className="text-2xl font-black tabular-nums">{formatCurrency(totalCents / 100)}</span>
            </button>
          </div>
        </>
      )}

      <ScanModal open={scanOpen} onClose={() => { setScanOpen(false); focusSearch() }} onCode={handleScan} />
      <PaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        totalCents={totalCents}
        units={units}
        online={online}
        stockWarning={!online && issues.size > 0}
        submitting={submitting}
        onConfirm={confirmSale}
      />
      <ReceiptModal saleId={receiptId} storeName={store.name} onNewSale={newSale} />
    </>
  )
}
