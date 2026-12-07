import { ArrowLeft, Clock, MapPin, PackageSearch, Phone, SearchX } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Alert, Button, Card, EmptyState, ErrorState, Pagination, Skeleton } from '../../../shared/components'
import { buttonClasses } from '../../../shared/components/styles'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { formatPhone } from '../../../shared/utils/format'
import { selectCart, useCartStore } from '../cart/cartStore'
import { CachedDataNotice } from '../components/CachedDataNotice'
import { CartBar } from '../components/CartBar'
import { CategoryChips } from '../components/CategoryChips'
import { ProductCard } from '../components/ProductCard'
import { ProductDetailModal } from '../components/ProductDetailModal'
import { SearchField } from '../components/SearchField'
import { StoreModes } from '../components/StoreCard'
import { StoreLogo } from '../components/StoreLogo'
import { useCartHydration } from '../hooks/useCart'
import { getStore, listCategories, listProducts } from '../services/catalogService'

const PAGE_SIZE = 24
const NO_PARAMS = {}

export default function StoreCatalogPage() {
  const { storeId } = useParams()
  const online = useOnlineStatus()
  useCartHydration()

  const [params, setParams] = useSearchParams()
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const categoryId = params.get('categoria') ?? ''
  const [searchInput, setSearchInput] = useState(params.get('q') ?? '')
  const search = useDebounce(searchInput.trim(), 400)

  const storeParams = useMemo(() => ({ storeId }), [storeId])
  const { data: store, error: storeError, reload: reloadStore } = useQuery(getStore, storeParams)
  const { data: categories } = useQuery(listCategories, NO_PARAMS)
  const productParams = useMemo(
    () => ({ storeId, page: search ? 0 : page, size: PAGE_SIZE, search, categoryId }),
    [storeId, page, search, categoryId],
  )
  const { data, error, loading, reload } = useQuery(listProducts, productParams)
  useDocumentTitle(store?.name ?? 'Tienda')

  const cart = useCartStore(selectCart(storeId))
  const addItem = useCartStore((state) => state.addItem)
  const setQuantity = useCartStore((state) => state.setQuantity)
  const removeItem = useCartStore((state) => state.removeItem)
  const [detail, setDetail] = useState(null)

  const quantityOf = (productId) => cart?.items.find((item) => item.productId === productId)?.quantity ?? 0

  const add = (product) => {
    if (!store) return
    addItem(store, product, 1)
    toast.success(`${product.name} en tu carrito`, { id: `cart-${product.id}`, duration: 1800 })
  }

  const updateParams = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
        return next
      },
      { replace: true },
    )

  if (storeError && !store) {
    return (
      <>
        <BackLink />
        <ErrorState error={storeError} onRetry={reloadStore} />
      </>
    )
  }

  const products = data?.content ?? []
  const filtered = Boolean(search || categoryId)
  const showCached = (data && (data.fromCache || !online)) || store?.fromCache

  return (
    <>
      <BackLink />
      {store ? <StoreHeader store={store} /> : <HeaderSkeleton />}

      <div className="mt-5 space-y-3">
        <SearchField
          label="Buscar productos"
          placeholder="Buscar en esta tienda"
          value={searchInput}
          onChange={setSearchInput}
        />
        {categories?.length > 0 && (
          <CategoryChips
            categories={categories}
            value={categoryId}
            onChange={(value) => updateParams({ categoria: value, pagina: null })}
          />
        )}
      </div>

      {showCached && <CachedDataNotice cachedAt={data?.cachedAt ?? store?.cachedAt} className="mt-4" />}
      {error && data && !error.offline && (
        <Alert tone="error" title="No pudimos actualizar los productos" className="mt-4">
          {error.message}
        </Alert>
      )}

      <section aria-label="Productos" className="mt-5">
        {error && !data ? (
          <ErrorState error={error} onRetry={reload} />
        ) : !data ? (
          <ProductsSkeleton />
        ) : products.length === 0 ? (
          filtered ? (
            <EmptyState
              icon={SearchX}
              title="Sin resultados"
              description="No encontramos productos con esa búsqueda o categoría."
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setSearchInput('')
                    updateParams({ categoria: null, q: null, pagina: null })
                  }}
                >
                  Ver todos los productos
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={PackageSearch}
              title={data.fromCache ? 'Sin productos guardados' : 'Esta tienda aún no tiene productos'}
              description={
                data.fromCache ? 'Conéctate a internet para ver el catálogo.' : 'Vuelve pronto para ver sus productos.'
              }
            />
          )
        ) : (
          <>
            <ul
              className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4"
              aria-busy={loading || undefined}
            >
              {products.map((product) => (
                <li key={product.id}>
                  <ProductCard
                    product={product}
                    quantity={quantityOf(product.id)}
                    onAdd={() => add(product)}
                    onChange={(quantity) => setQuantity(store?.id ?? storeId, product.id, quantity)}
                    onRemove={() => removeItem(store?.id ?? storeId, product.id)}
                    onOpen={() => setDetail(product)}
                  />
                </li>
              ))}
            </ul>
            {data.totalPages > 1 && (
              <div className="mt-4 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-900/5">
                <Pagination
                  page={data.page}
                  size={data.size}
                  totalPages={data.totalPages}
                  totalElements={data.totalElements}
                  disabled={loading}
                  onPageChange={(next) => updateParams({ pagina: next > 0 ? String(next + 1) : null })}
                />
              </div>
            )}
          </>
        )}
      </section>

      {/* Espacio para que la barra del carrito no tape los últimos productos. */}
      {cart && <div className="h-20" aria-hidden="true" />}
      <CartBar cart={cart} />

      <ProductDetailModal
        product={detail}
        quantity={detail ? quantityOf(detail.id) : 0}
        onClose={() => setDetail(null)}
        onAdd={() => add(detail)}
        onChange={(quantity) => setQuantity(store?.id ?? storeId, detail.id, quantity)}
        onRemove={() => removeItem(store?.id ?? storeId, detail.id)}
      />
    </>
  )
}

function BackLink() {
  return (
    <Link to="/cliente" className={buttonClasses({ variant: 'ghost', className: '-ml-3 mb-3' })}>
      <ArrowLeft className="size-5" aria-hidden="true" />
      Tiendas
    </Link>
  )
}

function StoreHeader({ store }) {
  return (
    <Card className="overflow-hidden">
      <div className="awning" aria-hidden="true" />
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:p-6">
        <StoreLogo store={store} size="lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">{store.name}</h1>
          {store.description && <p className="mt-1 text-stone-600">{store.description}</p>}
          <ul className="mt-3 flex flex-col gap-1.5 text-sm text-stone-600 sm:flex-row sm:flex-wrap sm:gap-x-5">
            {store.address && (
              <li className="flex items-start gap-1.5">
                <MapPin className="mt-0.5 size-4 shrink-0 text-stone-400" aria-hidden="true" />
                {store.address}
              </li>
            )}
            {store.openingHours && (
              <li className="flex items-center gap-1.5">
                <Clock className="size-4 shrink-0 text-stone-400" aria-hidden="true" />
                {store.openingHours}
              </li>
            )}
            {store.phone && (
              <li className="flex items-center gap-1.5">
                <Phone className="size-4 shrink-0 text-stone-400" aria-hidden="true" />
                <a href={`tel:${store.phone}`} className="font-semibold text-brand-800 underline-offset-2 hover:underline">
                  {formatPhone(store.phone)}
                </a>
              </li>
            )}
          </ul>
          <StoreModes store={store} className="mt-3 flex flex-wrap gap-1.5" />
        </div>
      </div>
    </Card>
  )
}

function HeaderSkeleton() {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-6 ring-1 ring-stone-900/5" aria-label="Cargando tienda">
      <Skeleton className="size-20 rounded-3xl" />
      <div className="flex-1 space-y-2">
        <Skeleton className="h-6 w-1/2" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </div>
  )
}

function ProductsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4" aria-label="Cargando productos">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="overflow-hidden rounded-2xl bg-white ring-1 ring-stone-900/5">
          <Skeleton className="aspect-square w-full rounded-none" />
          <div className="space-y-2 p-3">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-11 w-full" />
          </div>
        </div>
      ))}
    </div>
  )
}
