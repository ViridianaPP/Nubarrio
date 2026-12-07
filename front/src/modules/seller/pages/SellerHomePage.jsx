import { ArrowRight, ClipboardList, Package, PackageCheck, Receipt, Store, TriangleAlert } from 'lucide-react'
import { Link, Navigate } from 'react-router'
import { Badge, Card, ErrorState, LoadingScreen, Skeleton } from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useLiveQuery } from '../../../shared/hooks/useLiveQuery'
import { useQuery } from '../../../shared/hooks/useQuery'
import { selectUser, useSessionStore } from '../../auth'
import { FeatureCard, FeatureGrid } from '../../home/components/FeatureCard'
import { WelcomeHero } from '../../home/components/WelcomeHero'
import { ProductThumb } from '../components/ProductThumb'
import { StoreLogo } from '../components/StoreLogo'
import { sellerDb } from '../db'
import { useSeller } from '../hooks/sellerContext'
import { useAttentionCount } from '../orders/hooks/useAttentionCount'
import { TodaySalesCard } from '../pos/components/TodaySalesCard'
import { listLowStock } from '../services/productService'

const NO_PARAMS = {}

export default function SellerHomePage() {
  useDocumentTitle('Inicio')
  const user = useSessionStore(selectUser)
  const { store, loading, error, reload, canWrite } = useSeller()

  if (loading) return <LoadingScreen label="Cargando tu tienda…" />
  if (store === undefined && error) return <ErrorState error={error} onRetry={reload} />
  // Sin tienda, el primer paso es registrarla.
  if (store === null) return <Navigate to="/vendedor/tienda" replace />

  return (
    <>
      <WelcomeHero user={user} message="Este es el mostrador de tu tienda: revisa cómo va y surte a tiempo." />
      <div className="mt-6">
        <TodaySalesCard canSell={canWrite} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <StoreCard store={store} />
        <LowStockCard />
      </div>
      <FeatureGrid title="Accesos directos">
        <FeatureCard icon={Package} title="Productos" description="Precios, fotos y códigos de barras." to="/vendedor/productos" />
        <FeatureCard
          icon={ClipboardList}
          title="Inventario"
          description="Entradas, salidas y ajustes por conteo."
          to="/vendedor/inventario"
        />
        <FeatureCard
          icon={Receipt}
          title="Punto de venta"
          description="Cobra en mostrador, incluso sin internet."
          to="/vendedor/vender"
        />
        <OrdersFeatureCard />
      </FeatureGrid>
    </>
  )
}

/** Acceso a pedidos en línea con el número de pedidos por preparar. */
function OrdersFeatureCard() {
  const count = useAttentionCount()
  const description = count
    ? `${count === 1 ? 'Tienes 1 pedido' : `Tienes ${count} pedidos`} por preparar.`
    : 'Prepara pedidos para recoger o a domicilio.'
  return <FeatureCard icon={PackageCheck} title="Pedidos en línea" description={description} to="/vendedor/pedidos" />
}

function StoreCard({ store }) {
  const active = store.status === 'ACTIVE'
  const counts = useLiveQuery(async () => {
    const products = await sellerDb.products.toArray()
    return { total: products.length, active: products.filter((product) => product.active).length }
  }, [])

  return (
    <Card className="flex flex-col p-5 sm:p-6">
      <div className="flex items-center gap-4">
        <StoreLogo store={store} className="size-16" />
        <div className="min-w-0">
          <h2 className="truncate text-lg font-extrabold text-stone-900">{store.name}</h2>
          <Badge tone={active ? 'success' : 'danger'} dot className="mt-1">
            {active ? 'Tienda activa' : 'Tienda suspendida'}
          </Badge>
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3">
        <Stat label="Productos" value={counts?.total} />
        <Stat label="Activos" value={counts?.active} />
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        {store.pickupEnabled && <Badge tone="brand">Recoger en tienda</Badge>}
        {store.deliveryEnabled && <Badge tone="brand">Entrega a domicilio</Badge>}
      </div>
      <Link
        to="/vendedor/tienda"
        className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-4 text-sm font-bold text-brand-700 hover:text-brand-900"
      >
        <Store className="size-4.5" aria-hidden="true" />
        Ver datos de la tienda
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
    </Card>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-cream p-3 ring-1 ring-stone-900/5">
      <dt className="text-sm font-semibold text-stone-500">{label}</dt>
      <dd className="text-2xl font-black text-stone-900 tabular-nums">{value ?? '—'}</dd>
    </div>
  )
}

function LowStockCard() {
  const { data, error, loading } = useQuery(listLowStock, NO_PARAMS)
  // Sin conexión se calcula con la copia local.
  const cached = useLiveQuery(
    async () =>
      (await sellerDb.products.toArray())
        .filter((product) => product.active && product.stock <= product.minStock)
        .sort((a, b) => a.stock - b.stock),
    [],
  )
  const items = data ?? (error ? cached : null)

  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3 sm:px-6">
        <h2 className="flex items-center gap-2 text-lg font-extrabold text-stone-900">
          <TriangleAlert className="size-5 text-amber-600" aria-hidden="true" />
          Por surtir
        </h2>
        {items?.length > 0 && <Badge tone="warning">{items.length}</Badge>}
      </div>
      {error && !data && (
        <p className="px-5 pb-2 text-sm text-stone-500 sm:px-6">
          {error.offline ? 'Sin conexión: calculado con los datos guardados.' : error.message}
        </p>
      )}
      {!items || (loading && !data && !error) ? (
        <div className="space-y-3 px-5 pb-5 sm:px-6" aria-label="Cargando productos por surtir">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-12" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="px-5 pb-6 text-stone-600 sm:px-6">
          <strong className="font-bold text-emerald-800">Todo en orden.</strong> Ningún producto está por debajo de su
          stock mínimo.
        </p>
      ) : (
        <ul className="divide-y divide-stone-100 border-t border-stone-100">
          {items.slice(0, 6).map((product) => (
            <li key={product.id}>
              <Link
                to={`/vendedor/productos/${product.id}`}
                className="flex min-h-16 items-center gap-3 px-5 py-3 hover:bg-cream sm:px-6"
              >
                <ProductThumb product={product} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-stone-900">{product.name}</span>
                  <span className="block text-sm text-stone-500">Mínimo: {product.minStock}</span>
                </span>
                <span className={`text-right font-black tabular-nums ${product.stock <= 0 ? 'text-red-700' : 'text-amber-700'}`}>
                  {product.stock}
                  <span className="block text-xs font-semibold text-stone-500">en stock</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {items?.length > 6 && (
        <Link
          to="/vendedor/productos?stockBajo=1"
          className="flex min-h-12 items-center justify-center gap-1.5 border-t border-stone-100 text-sm font-bold text-brand-700"
        >
          Ver los {items.length} productos por surtir
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      )}
    </Card>
  )
}
