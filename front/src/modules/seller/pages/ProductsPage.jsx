import { Eye, Package, Pencil, Plus, Search, SearchX, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
  buttonClasses,
} from '../../../shared/components'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useLiveQuery } from '../../../shared/hooks/useLiveQuery'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { useOutbox } from '../../../shared/sync'
import { cn } from '../../../shared/utils/cn'
import { formatCurrency } from '../../../shared/utils/format'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { CacheNotice } from '../components/CacheNotice'
import { ActiveBadge, StockAmount, StockBadge } from '../components/ProductBadges'
import { ProductThumb } from '../components/ProductThumb'
import { ScanToFind } from '../components/ScanToFind'
import { StoreGate } from '../components/StoreGate'
import { sellerDb } from '../db'
import { useSeller } from '../hooks/sellerContext'
import { useProductsSync } from '../hooks/useProductsSync'
import { loadCategories, queryCachedProducts, uncacheProduct } from '../services/productCache'
import { deleteProduct } from '../services/productService'
import { MOVEMENT_OPERATION, projectStock } from '../sync/inventoryMovements'

const PAGE_SIZE = 12
const NO_PARAMS = {}
const STATUS_OPTIONS = [
  { value: 'true', label: 'Activos' },
  { value: 'false', label: 'Inactivos' },
]

export default function ProductsPage() {
  useDocumentTitle('Productos')
  return (
    <StoreGate>
      <ProductsView />
    </StoreGate>
  )
}

function ProductsView() {
  const { canWrite, userId } = useSeller()
  const online = useOnlineStatus()
  const { syncedAt, syncing, refresh } = useProductsSync()
  const { entries: outbox } = useOutbox({ userId, types: [MOVEMENT_OPERATION] })
  const { data: categories } = useQuery(loadCategories, NO_PARAMS)

  // Filtros en la URL, como en la muestra: se conservan al recargar y con "atrás".
  const [params, setParams] = useSearchParams()
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const categoryId = params.get('categoria') ?? ''
  const active = params.get('estado') ?? ''
  const lowStock = params.get('stockBajo') === '1'
  const [searchInput, setSearchInput] = useState(params.get('q') ?? '')
  const search = useDebounce(searchInput, 250)

  const updateParams = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
        return next
      },
      { replace: true },
    )

  useEffect(() => {
    setParams(
      (current) => {
        if ((current.get('q') ?? '') === search) return current
        const next = new URLSearchParams(current)
        if (search) next.set('q', search)
        else next.delete('q')
        next.delete('pagina')
        return next
      },
      { replace: true },
    )
  }, [search, setParams])

  // Al entrar se traen los cambios del servidor; la lista siempre se lee de la copia local.
  useEffect(() => {
    if (online) refresh({ silent: true })
  }, [online, refresh])

  const filters = { search: params.get('q') ?? '', categoryId, active, lowStock }
  const products = useLiveQuery(() => queryCachedProducts(filters), [filters])
  const totalCached = useLiveQuery(() => sellerDb.products.count(), [])

  const [pending, setPending] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const hasFilters = Boolean(filters.search || categoryId || active || lowStock)
  const totalElements = products?.length ?? 0
  const totalPages = Math.max(Math.ceil(totalElements / PAGE_SIZE), 1)
  const currentPage = Math.min(page, totalPages - 1)
  const rows = useMemo(
    () => (products ?? []).slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE),
    [products, currentPage],
  )
  const categoryOptions = (categories ?? []).map((category) => ({ value: String(category.id), label: category.name }))
  const projected = (product) => projectStock(product, outbox)

  const clearFilters = () => {
    setSearchInput('')
    setParams({}, { replace: true })
  }

  const handleDelete = async () => {
    setDeleting(true)
    try {
      const { message } = await deleteProduct(pending.id)
      await uncacheProduct(pending.id)
      notifySuccess(message)
      setPending(null)
    } catch (error) {
      notifyError(error)
    } finally {
      setDeleting(false)
    }
  }

  const neverSynced = !syncedAt && totalCached === 0

  const columns = [
    {
      key: 'product',
      header: 'Producto',
      render: (product) => <ProductIdentity product={product} />,
    },
    { key: 'category', header: 'Categoría', render: (product) => product.categoryName, className: 'text-stone-600' },
    {
      key: 'price',
      header: 'Precio',
      render: (product) => <span className="font-bold text-stone-900">{formatCurrency(product.price)}</span>,
      className: 'whitespace-nowrap text-right',
    },
    {
      key: 'stock',
      header: 'Stock',
      render: (product) => (
        <div className="flex flex-col items-start gap-1">
          <StockAmount stock={product.stock} projected={projected(product)} />
          <StockBadge stock={projected(product)} minStock={product.minStock} />
        </div>
      ),
    },
    { key: 'active', header: 'Estado', render: (product) => <ActiveBadge active={product.active} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      className: 'w-0 text-right',
      render: (product) => (
        <div className="flex justify-end gap-1">
          <Link
            to={`/vendedor/productos/${product.id}`}
            aria-label={`Ver ${product.name}`}
            title="Ver detalle"
            className={buttonClasses({ variant: 'ghost', size: 'icon' })}
          >
            <Eye className="size-5" aria-hidden="true" />
          </Link>
          {canWrite && (
            <>
              <Link
                to={`/vendedor/productos/${product.id}/editar`}
                aria-label={`Editar ${product.name}`}
                title="Editar"
                className={buttonClasses({ variant: 'ghost', size: 'icon' })}
              >
                <Pencil className="size-5" aria-hidden="true" />
              </Link>
              <IconButton
                icon={Trash2}
                label={`Eliminar ${product.name}`}
                variant="danger-ghost"
                onClick={() => setPending(product)}
              />
            </>
          )}
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Mi tienda"
        title="Productos"
        description={
          totalCached ? `${totalCached} ${totalCached === 1 ? 'producto' : 'productos'} en tu catálogo` : 'Tu catálogo y existencias.'
        }
        actions={
          <>
            <ScanToFind canCreate={canWrite} />
            {canWrite && (
              <Link to="/vendedor/productos/nuevo" className={buttonClasses()}>
                <Plus className="size-5" aria-hidden="true" />
                Nuevo producto
              </Link>
            )}
          </>
        }
      />

      <div className="mb-4">
        <CacheNotice syncedAt={syncedAt} syncing={syncing} onRefresh={online ? () => refresh() : undefined} />
      </div>

      <Card className="overflow-hidden">
        <div role="search" className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-[minmax(0,1fr)_12rem_10rem_auto]">
          <Input
            type="search"
            aria-label="Buscar productos"
            placeholder="Buscar por nombre o código"
            icon={Search}
            className="sm:col-span-2 lg:col-span-1"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <Select
            aria-label="Filtrar por categoría"
            placeholder="Categoría: todas"
            className="sm:col-span-2 lg:col-span-1"
            options={categoryOptions}
            value={categoryId}
            onChange={(event) => updateParams({ categoria: event.target.value, pagina: null })}
          />
          <div className="grid grid-cols-2 gap-3 sm:col-span-2 lg:contents">
            <Select
              aria-label="Filtrar por estado"
              placeholder="Estado: todos"
              options={STATUS_OPTIONS}
              value={active}
              onChange={(event) => updateParams({ estado: event.target.value, pagina: null })}
            />
            <button
              type="button"
              aria-pressed={lowStock}
              onClick={() => updateParams({ stockBajo: lowStock ? null : '1', pagina: null })}
              className={cn(
                'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold ring-1 ring-inset transition-colors',
                lowStock
                  ? 'bg-amber-100 text-amber-950 ring-amber-400'
                  : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50',
              )}
            >
              <TriangleAlert className="size-4.5" aria-hidden="true" />
              Stock bajo
            </button>
          </div>
        </div>

        <div className="border-t border-stone-100">
          {products === undefined || (neverSynced && syncing) ? (
            <ListSkeleton />
          ) : neverSynced && !online ? (
            <ErrorState error={{ offline: true }} onRetry={() => refresh()} />
          ) : rows.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="Sin resultados"
                description="No encontramos productos con esos filtros."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Package}
                title="Aún no tienes productos"
                description="Da de alta tu primer producto; puedes escanear su código de barras."
                action={
                  canWrite && (
                    <Link to="/vendedor/productos/nuevo" className={buttonClasses()}>
                      <Plus className="size-5" aria-hidden="true" />
                      Nuevo producto
                    </Link>
                  )
                }
              />
            )
          ) : (
            <>
              <DataTable
                caption="Lista de productos"
                columns={columns}
                rows={rows}
                renderCard={(product) => <ProductCard product={product} projected={projected(product)} />}
              />
              <Pagination
                page={currentPage}
                size={PAGE_SIZE}
                totalPages={totalPages}
                totalElements={totalElements}
                onPageChange={(next) => updateParams({ pagina: next > 0 ? String(next + 1) : null })}
              />
            </>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={Boolean(pending)}
        loading={deleting}
        tone="danger"
        title={`¿Eliminar ${pending?.name ?? 'el producto'}?`}
        description="Dejará de aparecer en tu catálogo y en el punto de venta. Su historial de inventario se conserva."
        confirmLabel="Eliminar"
        onConfirm={handleDelete}
        onCancel={() => setPending(null)}
      />
    </>
  )
}

function ProductIdentity({ product }) {
  return (
    <Link to={`/vendedor/productos/${product.id}`} className="group flex min-w-0 items-center gap-3">
      <ProductThumb product={product} />
      <span className="min-w-0">
        <span className="block truncate font-bold text-stone-900 group-hover:text-brand-800 group-hover:underline">
          {product.name}
        </span>
        <span className="block truncate font-mono text-xs text-stone-500">{product.barcode || 'Sin código'}</span>
      </span>
    </Link>
  )
}

function ProductCard({ product, projected }) {
  return (
    <Link to={`/vendedor/productos/${product.id}`} className="-m-2 flex gap-3 rounded-xl p-2 hover:bg-cream">
      <ProductThumb product={product} size="md" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 font-bold text-stone-900">{product.name}</p>
          <p className="shrink-0 font-extrabold text-stone-900">{formatCurrency(product.price)}</p>
        </div>
        <p className="truncate text-sm text-stone-500">{product.categoryName}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
          <StockAmount stock={product.stock} projected={projected} />
          <StockBadge stock={projected} minStock={product.minStock} />
          {!product.active && <ActiveBadge active={false} />}
        </div>
      </div>
    </Link>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-4 p-4 sm:p-6" aria-label="Cargando productos">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-12 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  )
}
