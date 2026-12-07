import { LocateFixed, SearchX, Store } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Alert, Button, EmptyState, ErrorState, PageHeader, Pagination, Skeleton } from '../../../shared/components'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../shared/hooks/useQuery'
import { selectUser, useSessionStore } from '../../auth'
import { CachedDataNotice } from '../components/CachedDataNotice'
import { SearchField } from '../components/SearchField'
import { StoreCard } from '../components/StoreCard'
import { listStores } from '../services/catalogService'
import { distanceKm, getCurrentPosition } from '../utils/geo'

const PAGE_SIZE = 24

export default function StoresPage() {
  useDocumentTitle('Tiendas')
  const user = useSessionStore(selectUser)
  const online = useOnlineStatus()
  const [params, setParams] = useSearchParams()
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const [searchInput, setSearchInput] = useState(params.get('q') ?? '')
  const search = useDebounce(searchInput.trim(), 400)

  const [location, setLocation] = useState(null)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')

  const queryParams = useMemo(() => ({ page: search ? 0 : page, size: PAGE_SIZE, search }), [page, search])
  const { data, error, loading, reload } = useQuery(listStores, queryParams)

  const stores = useMemo(() => {
    const rows = (data?.content ?? []).map((store) => ({
      store,
      distance: location ? distanceKm(location, { lat: store.latitude, lng: store.longitude }) : null,
    }))
    if (!location) return rows
    // Las tiendas sin ubicación registrada van al final.
    return rows.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity))
  }, [data, location])

  const sortByDistance = async () => {
    if (location) {
      setLocation(null)
      return
    }
    setLocating(true)
    setLocationError('')
    try {
      setLocation(await getCurrentPosition())
    } catch (geoError) {
      setLocationError(geoError.message)
    } finally {
      setLocating(false)
    }
  }

  const changePage = (next) =>
    setParams(
      (current) => {
        const nextParams = new URLSearchParams(current)
        if (next > 0) nextParams.set('pagina', String(next + 1))
        else nextParams.delete('pagina')
        return nextParams
      },
      { replace: true },
    )

  const showCached = data && (data.fromCache || !online)

  return (
    <>
      <PageHeader
        eyebrow={user?.name ? `Hola, ${user.name}` : 'Explora'}
        title="Tiendas de tu barrio"
        description="Elige una tienda, arma tu pedido y recógelo o recíbelo en casa."
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchField
          label="Buscar tiendas"
          placeholder="Buscar por nombre o dirección"
          value={searchInput}
          onChange={setSearchInput}
          className="flex-1"
        />
        <Button
          variant={location ? 'primary' : 'secondary'}
          icon={LocateFixed}
          loading={locating}
          onClick={sortByDistance}
          aria-pressed={Boolean(location)}
        >
          {location ? 'Ordenadas por cercanía' : 'Ordenar por cercanía'}
        </Button>
      </div>

      {locationError && (
        <Alert tone="warning" className="mb-4">
          {locationError}
        </Alert>
      )}
      {showCached && <CachedDataNotice cachedAt={data.cachedAt} className="mb-4" />}
      {error && data && !error.offline && (
        <Alert tone="error" title="No pudimos actualizar las tiendas" className="mb-4">
          {error.message}
        </Alert>
      )}

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : !data ? (
        <StoresSkeleton />
      ) : stores.length === 0 ? (
        search ? (
          <EmptyState
            icon={SearchX}
            title="Sin resultados"
            description={`No encontramos tiendas con “${search}”.`}
            action={
              <Button variant="secondary" onClick={() => setSearchInput('')}>
                Limpiar búsqueda
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={Store}
            title="Aún no hay tiendas disponibles"
            description="Pronto se sumarán las tienditas de tu barrio."
          />
        )
      ) : (
        <>
          <p className="sr-only" aria-live="polite">
            {data.totalElements} {data.totalElements === 1 ? 'tienda encontrada' : 'tiendas encontradas'}
          </p>
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3" aria-busy={loading || undefined}>
            {stores.map(({ store, distance }) => (
              <li key={store.id}>
                <StoreCard store={store} distance={distance} />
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
                onPageChange={changePage}
              />
            </div>
          )}
        </>
      )}
    </>
  )
}

function StoresSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3" aria-label="Cargando tiendas">
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex flex-col gap-3 rounded-2xl bg-white p-5 ring-1 ring-stone-900/5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-14 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <Skeleton className="h-5 w-1/2" />
        </div>
      ))}
    </div>
  )
}
