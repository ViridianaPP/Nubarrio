import { ClipboardList, PackagePlus, SearchX } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  Alert,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Pagination,
  Select,
  Skeleton,
} from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useLiveQuery } from '../../../shared/hooks/useLiveQuery'
import { useQuery } from '../../../shared/hooks/useQuery'
import { formatDateTime } from '../../../shared/utils/format'
import { MovementFormModal } from '../components/MovementFormModal'
import { MovementQuantity, MovementTypeBadge } from '../components/MovementBits'
import { StoreGate } from '../components/StoreGate'
import { sellerDb } from '../db'
import { useSeller } from '../hooks/sellerContext'
import { listMovements } from '../services/inventoryService'
import { fromServerDate, localDayBoundary, toServerDateTime } from '../utils/dates'
import { MOVEMENT_TYPE_OPTIONS } from '../utils/labels'

const PAGE_SIZE = 15

export default function InventoryPage() {
  useDocumentTitle('Inventario')
  return (
    <StoreGate>
      <InventoryView />
    </StoreGate>
  )
}

function InventoryView() {
  const { canWrite } = useSeller()
  const [params, setParams] = useSearchParams()
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const productId = params.get('producto') ?? ''
  const type = params.get('tipo') ?? ''
  const from = params.get('desde') ?? ''
  const to = params.get('hasta') ?? ''
  const invalidRange = Boolean(from && to && from > to)
  const [registering, setRegistering] = useState(false)

  const updateParams = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
        return next
      },
      { replace: true },
    )

  const query = {
    page,
    size: PAGE_SIZE,
    productId: productId ? Number(productId) : undefined,
    type,
    from: invalidRange ? undefined : toServerDateTime(localDayBoundary(from)),
    to: invalidRange ? undefined : toServerDateTime(localDayBoundary(to, true)),
  }
  const { data, error, loading, reload } = useQuery(listMovements, query)
  const products = useLiveQuery(
    async () => (await sellerDb.products.toArray()).sort((a, b) => a.name.localeCompare(b.name, 'es-MX')),
    [],
    [],
  )
  const productOptions = products.map((product) => ({ value: String(product.id), label: product.name }))
  const movements = data?.content ?? []
  const hasFilters = Boolean(productId || type || from || to)

  const columns = [
    {
      key: 'createdAt',
      header: 'Fecha',
      render: (movement) => formatDateTime(fromServerDate(movement.createdAt)),
      className: 'whitespace-nowrap text-stone-600',
    },
    {
      key: 'product',
      header: 'Producto',
      render: (movement) => (
        <Link to={`/vendedor/productos/${movement.productId}`} className="font-bold text-stone-900 hover:underline">
          {movement.productName}
        </Link>
      ),
    },
    { key: 'type', header: 'Tipo', render: (movement) => <MovementTypeBadge type={movement.type} /> },
    {
      key: 'quantity',
      header: <span className="block text-right">Cantidad</span>,
      render: (movement) => <MovementQuantity movement={movement} />,
    },
    {
      key: 'reason',
      header: 'Motivo',
      render: (movement) => (
        <div className="max-w-64">
          <p className="truncate text-stone-700" title={movement.reason}>
            {movement.reason || '—'}
          </p>
          <p className="truncate text-xs text-stone-500">{movement.createdByName}</p>
        </div>
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Mi tienda"
        title="Inventario"
        description="Historial de entradas, salidas, ajustes y ventas de tus productos."
        actions={
          canWrite && (
            <Button icon={PackagePlus} onClick={() => setRegistering(true)}>
              Registrar movimiento
            </Button>
          )
        }
      />

      <Card className="overflow-hidden">
        <div role="search" className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
          <Select
            label="Producto"
            placeholder="Todos"
            options={productOptions}
            value={productId}
            onChange={(event) => updateParams({ producto: event.target.value, pagina: null })}
          />
          <Select
            label="Tipo"
            placeholder="Todos"
            options={MOVEMENT_TYPE_OPTIONS}
            value={type}
            onChange={(event) => updateParams({ tipo: event.target.value, pagina: null })}
          />
          <Input
            label="Desde"
            type="date"
            value={from}
            max={to || undefined}
            onChange={(event) => updateParams({ desde: event.target.value, pagina: null })}
            error={invalidRange ? 'Debe ser anterior a la fecha final' : undefined}
          />
          <Input
            label="Hasta"
            type="date"
            value={to}
            min={from || undefined}
            onChange={(event) => updateParams({ hasta: event.target.value, pagina: null })}
          />
        </div>
        {error && data && (
          <div className="px-4 pb-4 sm:px-6">
            <Alert tone={error.offline ? 'warning' : 'error'} title="No pudimos actualizar el historial">
              {error.offline ? 'Estás viendo la última información cargada.' : error.message}{' '}
              <button type="button" onClick={reload} className="cursor-pointer font-bold underline underline-offset-2">
                Reintentar
              </button>
            </Alert>
          </div>
        )}
        <div className="border-t border-stone-100">
          {error && !data ? (
            error.offline ? (
              <EmptyState
                icon={ClipboardList}
                title="El historial necesita internet"
                description="Sin conexión puedes registrar movimientos; se enviarán solos y aparecerán aquí al sincronizar."
                action={
                  <Button variant="secondary" onClick={reload}>
                    Reintentar
                  </Button>
                }
              />
            ) : (
              <ErrorState error={error} onRetry={reload} />
            )
          ) : !data ? (
            <ListSkeleton />
          ) : movements.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="Sin movimientos"
                description="No hay movimientos con esos filtros."
                action={
                  <Button variant="secondary" onClick={() => setParams({}, { replace: true })}>
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={ClipboardList}
                title="Aún no hay movimientos"
                description="Aquí verás cada entrada, salida, ajuste y venta."
              />
            )
          ) : (
            <>
              <DataTable
                caption="Movimientos de inventario"
                columns={columns}
                rows={movements}
                busy={loading}
                renderCard={(movement) => (
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/vendedor/productos/${movement.productId}`}
                        className="block truncate font-bold text-stone-900 hover:underline"
                      >
                        {movement.productName}
                      </Link>
                      <div className="mt-1">
                        <MovementTypeBadge type={movement.type} />
                      </div>
                      {movement.reason && <p className="mt-1 text-sm text-stone-600">{movement.reason}</p>}
                      <p className="mt-0.5 text-xs text-stone-500">{formatDateTime(fromServerDate(movement.createdAt))}</p>
                    </div>
                    <MovementQuantity movement={movement} />
                  </div>
                )}
              />
              <Pagination
                page={data.page}
                size={data.size}
                totalPages={data.totalPages}
                totalElements={data.totalElements}
                disabled={loading}
                onPageChange={(next) => updateParams({ pagina: next > 0 ? String(next + 1) : null })}
              />
            </>
          )}
        </div>
      </Card>

      {registering && (
        <MovementFormModal
          product={productId ? products.find((product) => String(product.id) === productId) : undefined}
          lockProduct={false}
          onClose={() => setRegistering(false)}
          onDone={reload}
        />
      )}
    </>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-4 p-4 sm:p-6" aria-label="Cargando movimientos">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-12" />
      ))}
    </div>
  )
}
