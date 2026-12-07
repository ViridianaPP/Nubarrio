import { Ban, CircleCheck, Eye, SearchX, Store } from 'lucide-react'
import { useState } from 'react'
import {
  Alert,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  IconButton,
  ListSkeleton,
  PageHeader,
  Pagination,
} from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useQuery } from '../../../shared/hooks/useQuery'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { formatDate, fullName } from '../../../shared/utils/format'
import { StoreLogo, StoreModalities, StoreStatusBadge } from '../components/StoreBadges'
import { StoreDetailModal } from '../components/StoreDetailModal'
import { StoreFilters } from '../components/StoreFilters'
import { StoreStatusDialog } from '../components/StoreStatusDialog'
import { listStores, STORE_STATUS } from '../services/storeService'

const PAGE_SIZE = 10

export default function StoresPage() {
  useDocumentTitle('Tiendas')
  const { params, page, search, searchInput, setSearchInput, setFilter, setPage, clearFilters } = useUrlFilters()
  const status = params.get('estado') ?? ''

  const { data, error, loading, reload } = useQuery(listStores, { page, size: PAGE_SIZE, search, status })

  const [detail, setDetail] = useState(null) // tienda abierta en la ficha
  const [changing, setChanging] = useState(null) // tienda a suspender o reactivar

  const stores = data?.content ?? []
  const hasFilters = Boolean(search || status)

  const openStatusChange = (store) => {
    setDetail(null)
    setChanging(store)
  }

  const handleStatusChanged = () => {
    setChanging(null)
    reload()
  }

  const actions = (store) => <StoreActions store={store} onView={setDetail} onChangeStatus={openStatusChange} />

  const columns = [
    { key: 'store', header: 'Tienda', render: (store) => <StoreIdentity store={store} /> },
    { key: 'owner', header: 'Dueño', render: (store) => <OwnerInfo owner={store.owner} /> },
    { key: 'modalities', header: 'Modalidades', render: (store) => <StoreModalities store={store} /> },
    { key: 'status', header: 'Estado', render: (store) => <StoreStatusBadge status={store.status} /> },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      className: 'w-0 text-right',
      render: actions,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Tiendas"
        description={data ? countLabel(data.totalElements, hasFilters) : 'Las tienditas registradas en Nubarrio.'}
      />

      <Card className="overflow-hidden">
        <StoreFilters
          search={searchInput}
          status={status}
          onSearchChange={setSearchInput}
          onStatusChange={(value) => setFilter('estado', value)}
        />
        {error && data && (
          <div className="px-4 pb-4 sm:px-6">
            <Alert tone={error.offline ? 'warning' : 'error'} title="No pudimos actualizar la lista">
              {error.offline ? 'Estás viendo la última información cargada.' : error.message}{' '}
              <button type="button" onClick={reload} className="cursor-pointer font-bold underline underline-offset-2">
                Reintentar
              </button>
            </Alert>
          </div>
        )}
        <div className="border-t border-stone-100">
          {error && !data ? (
            <ErrorState error={error} onRetry={reload} />
          ) : !data ? (
            <ListSkeleton label="Cargando tiendas" rounded="rounded-xl" />
          ) : stores.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="Sin resultados"
                description="No encontramos tiendas con esos filtros."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Store}
                title="Aún no hay tiendas"
                description="Aparecerán aquí cuando los vendedores registren su tienda."
              />
            )
          ) : (
            <>
              <DataTable
                caption="Lista de tiendas"
                columns={columns}
                rows={stores}
                busy={loading}
                renderCard={(store) => (
                  <div className="flex flex-col gap-3">
                    <StoreIdentity store={store} />
                    <div className="space-y-2 pl-14">
                      <OwnerInfo owner={store.owner} />
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StoreStatusBadge status={store.status} />
                        <StoreModalities store={store} />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pl-14">
                      <span className="text-sm text-stone-500">Alta: {formatDate(store.createdAt)}</span>
                      {actions(store)}
                    </div>
                  </div>
                )}
              />
              <Pagination
                page={data.page}
                size={data.size}
                totalPages={data.totalPages}
                totalElements={data.totalElements}
                disabled={loading}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </Card>

      {detail && <StoreDetailModal store={detail} onClose={() => setDetail(null)} onChangeStatus={openStatusChange} />}

      {changing && (
        <StoreStatusDialog
          key={changing.id}
          store={changing}
          onClose={() => setChanging(null)}
          onChanged={handleStatusChanged}
        />
      )}
    </>
  )
}

function StoreIdentity({ store }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <StoreLogo store={store} />
      <div className="min-w-0">
        <p className="truncate font-bold text-stone-900">{store.name}</p>
        <p className="truncate text-sm text-stone-600">{store.address}</p>
      </div>
    </div>
  )
}

function OwnerInfo({ owner }) {
  if (!owner) return <span className="text-sm text-stone-500">—</span>
  return (
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-stone-800">{fullName(owner)}</p>
      <p className="truncate text-sm text-stone-600">{owner.email}</p>
    </div>
  )
}

function StoreActions({ store, onView, onChangeStatus }) {
  const active = store.status === STORE_STATUS.ACTIVE
  return (
    <div className="flex items-center justify-end gap-1">
      <IconButton icon={Eye} label={`Ver detalle de ${store.name}`} onClick={() => onView(store)} />
      <IconButton
        icon={active ? Ban : CircleCheck}
        label={active ? `Suspender ${store.name}` : `Reactivar ${store.name}`}
        onClick={() => onChangeStatus(store)}
        className={active ? 'text-amber-700 hover:bg-amber-50' : 'text-emerald-700 hover:bg-emerald-50'}
      />
    </div>
  )
}

function countLabel(total, filtered) {
  if (filtered) return `${total} ${total === 1 ? 'tienda encontrada' : 'tiendas encontradas'}`
  return `${total} ${total === 1 ? 'tienda registrada' : 'tiendas registradas'}`
}
