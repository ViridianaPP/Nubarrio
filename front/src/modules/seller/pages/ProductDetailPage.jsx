import { ArrowLeft, ArrowRight, ClipboardList, PackagePlus, Pencil, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  LoadingScreen,
  PageHeader,
  Skeleton,
  buttonClasses,
} from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useLiveQuery } from '../../../shared/hooks/useLiveQuery'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { useOutbox } from '../../../shared/sync'
import { formatCurrency, formatDateTime } from '../../../shared/utils/format'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { MovementFormModal } from '../components/MovementFormModal'
import { MovementQuantity, MovementTypeBadge } from '../components/MovementBits'
import { ActiveBadge, StockBadge } from '../components/ProductBadges'
import { ProductThumb } from '../components/ProductThumb'
import { StoreGate } from '../components/StoreGate'
import { useSeller } from '../hooks/sellerContext'
import { cacheProduct, getCachedProduct, uncacheProduct } from '../services/productCache'
import { listMovements } from '../services/inventoryService'
import { deleteProduct, getProduct } from '../services/productService'
import { MOVEMENT_OPERATION, projectStock } from '../sync/inventoryMovements'
import { fromServerDate } from '../utils/dates'
import { describeMovement } from '../utils/labels'

export default function ProductDetailPage() {
  return (
    <StoreGate>
      <ProductDetail />
    </StoreGate>
  )
}

function ProductDetail() {
  const { productId } = useParams()
  const id = Number(productId)
  const navigate = useNavigate()
  const online = useOnlineStatus()
  const { canWrite, userId } = useSeller()
  const { entries } = useOutbox({ userId, types: [MOVEMENT_OPERATION] })
  const [state, setState] = useState({ id: null, error: null })
  const [movementType, setMovementType] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [movementsVersion, setMovementsVersion] = useState(0)

  // El detalle se lee de la copia local (en vivo) y se refresca desde el servidor al entrar.
  const product = useLiveQuery(async () => (await getCachedProduct(id)) ?? null, [id])
  useDocumentTitle(product?.name ?? 'Producto')

  useEffect(() => {
    const controller = new AbortController()
    getProduct(id, { signal: controller.signal })
      .then((fresh) => cacheProduct(fresh).then(() => setState({ id, error: null })))
      .catch((error) => {
        if (controller.signal.aborted) return
        if (error.status === 404) uncacheProduct(id)
        setState({ id, error })
      })
    return () => controller.abort()
  }, [id, online, movementsVersion])

  const fetched = state.id === id
  const error = fetched ? state.error : null

  if (product === undefined || (!product && !fetched)) return <LoadingScreen label="Cargando producto…" />
  if (!product) {
    if (error?.status === 404 || !error) {
      return (
        <EmptyState
          title="Producto no encontrado"
          description="Es posible que se haya eliminado."
          action={
            <Link to="/vendedor/productos" className={buttonClasses({ variant: 'secondary' })}>
              Volver a productos
            </Link>
          }
        />
      )
    }
    return <ErrorState error={error} onRetry={() => setMovementsVersion((value) => value + 1)} />
  }

  const projected = projectStock(product, entries)
  const pendingHere = entries.filter((entry) => entry.payload.productId === product.id)

  const handleDelete = async () => {
    setDeleting(true)
    try {
      const { message } = await deleteProduct(product.id)
      await uncacheProduct(product.id)
      notifySuccess(message)
      navigate('/vendedor/productos', { replace: true })
    } catch (deleteError) {
      notifyError(deleteError)
      setDeleting(false)
    }
  }

  return (
    <>
      <Link
        to="/vendedor/productos"
        className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-stone-600 hover:text-stone-900"
      >
        <ArrowLeft className="size-4.5" aria-hidden="true" />
        Productos
      </Link>
      <PageHeader
        eyebrow={product.categoryName}
        title={product.name}
        actions={
          canWrite && (
            <>
              <Link to={`/vendedor/productos/${product.id}/editar`} className={buttonClasses({ variant: 'secondary' })}>
                <Pencil className="size-5" aria-hidden="true" />
                Editar
              </Link>
              <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirming(true)}>
                Eliminar
              </Button>
            </>
          )
        }
      />
      {error && !error.offline && (
        <Alert tone="error" className="mb-4">
          {error.message}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
        <Card className="overflow-hidden">
          <ProductThumb product={product} size="lg" className="aspect-square rounded-none ring-0" />
          <dl className="space-y-3 p-5">
            <Row label="Precio">
              <span className="text-xl font-black text-stone-900">{formatCurrency(product.price)}</span>
            </Row>
            <Row label="Código de barras">
              <span className="font-mono">{product.barcode || 'Sin código'}</span>
            </Row>
            <Row label="Estado">
              <ActiveBadge active={product.active} />
            </Row>
          </dl>
          {product.description && <p className="border-t border-stone-100 p-5 text-sm text-stone-600">{product.description}</p>}
        </Card>

        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-stone-500">Existencias</p>
                <p className="text-4xl font-black text-stone-900 tabular-nums">
                  {projected}
                  <span className="ml-1.5 text-base font-bold text-stone-500">{projected === 1 ? 'pieza' : 'piezas'}</span>
                </p>
                <p className="mt-1 text-sm text-stone-600">Mínimo: {product.minStock}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <StockBadge stock={projected} minStock={product.minStock} />
                  {projected !== product.stock && <Badge tone="warning">Con cambios por sincronizar</Badge>}
                </div>
              </div>
              {canWrite && (
                <div className="flex w-full flex-col gap-2 sm:w-auto">
                  <Button icon={PackagePlus} onClick={() => setMovementType('ENTRY')}>
                    Registrar movimiento
                  </Button>
                  <Button variant="secondary" onClick={() => setMovementType('ADJUSTMENT')}>
                    Ajustar por conteo
                  </Button>
                </div>
              )}
            </div>
            {pendingHere.length > 0 && (
              <ul className="mt-5 space-y-2 border-t border-stone-100 pt-4" aria-label="Movimientos sin sincronizar">
                {pendingHere.map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="text-stone-700">{describeMovement(entry.payload)}</span>
                    <Badge tone={entry.status === 'REJECTED' ? 'danger' : 'warning'}>
                      {entry.status === 'REJECTED' ? 'Rechazado' : 'Por sincronizar'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <RecentMovements productId={product.id} version={movementsVersion} />
        </div>
      </div>

      {movementType && (
        <MovementFormModal
          product={product}
          initialType={movementType}
          onClose={() => setMovementType(null)}
          onDone={() => setMovementsVersion((value) => value + 1)}
        />
      )}

      <ConfirmDialog
        open={confirming}
        loading={deleting}
        tone="danger"
        title={`¿Eliminar ${product.name}?`}
        description="Dejará de aparecer en tu catálogo y en el punto de venta. Su historial de inventario se conserva."
        confirmLabel="Eliminar"
        onConfirm={handleDelete}
        onCancel={() => setConfirming(false)}
      />
    </>
  )
}

function Row({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-sm font-semibold text-stone-500">{label}</dt>
      <dd className="text-right text-stone-900">{children}</dd>
    </div>
  )
}

function RecentMovements({ productId, version }) {
  // `version` no se envía: solo fuerza a recargar después de registrar un movimiento.
  const params = { productId, page: 0, size: 5, version }
  const { data, error, reload } = useQuery(listMovements, params)
  const movements = data?.content ?? []

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 sm:px-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
          <ClipboardList className="size-5 text-brand-700" aria-hidden="true" />
          Últimos movimientos
        </h2>
      </div>
      {error && !data ? (
        <ErrorState error={error} onRetry={reload} className="py-8" />
      ) : !data ? (
        <div className="space-y-3 px-5 pb-5 sm:px-6">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-10" />
          ))}
        </div>
      ) : movements.length === 0 ? (
        <p className="px-5 pb-6 text-stone-600 sm:px-6">Sin movimientos registrados.</p>
      ) : (
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {movements.map((movement) => (
            <li key={movement.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
              <div className="min-w-0 flex-1">
                <MovementTypeBadge type={movement.type} />
                <p className="mt-1 truncate text-sm text-stone-600">{movement.reason}</p>
                <p className="text-xs text-stone-500">{formatDateTime(fromServerDate(movement.createdAt))}</p>
              </div>
              <MovementQuantity movement={movement} />
            </li>
          ))}
        </ul>
      )}
      {data?.totalElements > 0 && (
        <Link
          to={`/vendedor/inventario?producto=${productId}`}
          className="flex min-h-12 items-center justify-center gap-1.5 border-t border-stone-100 text-sm font-bold text-brand-700"
        >
          Ver todo el historial
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </Card>
  )
}
