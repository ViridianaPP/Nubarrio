import { ReceiptText, ScanBarcode, SearchX } from 'lucide-react'
import { useEffect, useState } from 'react'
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
  buttonClasses,
} from '../../../../shared/components'
import { useDocumentTitle } from '../../../../shared/hooks/useDocumentTitle'
import { useQuery } from '../../../../shared/hooks/useQuery'
import { onSyncComplete } from '../../../../shared/sync'
import { formatCurrency, formatDate, formatDateTime } from '../../../../shared/utils/format'
import { StoreGate } from '../../components/StoreGate'
import { useSeller } from '../../hooks/sellerContext'
import { fromServerDate, localDayBoundary, toServerDateTime } from '../../utils/dates'
import { PendingSales } from '../components/PendingSales'
import { ConflictBadge, OfflineSaleBadge, SaleStatusBadge } from '../components/SaleBadges'
import { SaleConflicts } from '../components/SaleConflicts'
import { SaleDetailModal } from '../components/SaleDetailModal'
import { SalesSummary } from '../components/SalesSummary'
import { getSalesSummary, listConflicts, listSales } from '../services/saleService'

const PAGE_SIZE = 15
const CONFLICTS_SIZE = 5
const STATUS_OPTIONS = [
  { value: 'COMPLETED', label: 'Completadas' },
  { value: 'CANCELLED', label: 'Canceladas' },
]

/** "YYYY-MM-DD" de hoy en hora local. */
const todayKey = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

export default function SalesPage() {
  useDocumentTitle('Ventas')
  return (
    <StoreGate>
      <SalesView />
    </StoreGate>
  )
}

function SalesView() {
  const { userId, store, canWrite } = useSeller()
  const [params, setParams] = useSearchParams()
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const conflictsPage = Math.max(Number(params.get('conflictos') ?? 1) - 1, 0)
  const from = params.get('desde') ?? ''
  const to = params.get('hasta') ?? ''
  const status = params.get('estado') ?? ''
  const invalidRange = Boolean(from && to && from > to)
  const [openId, setOpenId] = useState(null)

  const updateParams = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
        return next
      },
      { replace: true },
    )

  const range = invalidRange
    ? {}
    : { from: toServerDateTime(localDayBoundary(from)) ?? undefined, to: toServerDateTime(localDayBoundary(to, true)) ?? undefined }
  // Sin fechas, el resumen es del día de hoy.
  const today = todayKey()
  const summaryRange =
    from || to
      ? range
      : { from: toServerDateTime(localDayBoundary(today)), to: toServerDateTime(localDayBoundary(today, true)) }

  const sales = useQuery(listSales, { page, size: PAGE_SIZE, status, ...range })
  const summary = useQuery(getSalesSummary, summaryRange)
  const conflicts = useQuery(listConflicts, { page: conflictsPage, size: CONFLICTS_SIZE })

  // Al sincronizarse ventas del dispositivo, se recargan los datos del servidor.
  const { reload: reloadSales } = sales
  const { reload: reloadSummary } = summary
  const { reload: reloadConflicts } = conflicts
  useEffect(
    () =>
      onSyncComplete(({ synced }) => {
        if (synced > 0) {
          reloadSales()
          reloadSummary()
          reloadConflicts()
        }
      }),
    [reloadSales, reloadSummary, reloadConflicts],
  )

  const reloadAll = () => {
    reloadSales()
    reloadSummary()
    reloadConflicts()
  }

  const summaryTitle = from || to ? `Resumen ${rangeLabel(from, to)}` : 'Resumen de hoy'
  const rows = sales.data?.content ?? []
  const hasFilters = Boolean(from || to || status)

  const columns = [
    { key: 'saleNumber', header: 'Folio', render: (sale) => <span className="font-extrabold text-stone-900">#{sale.saleNumber}</span> },
    {
      key: 'soldAt',
      header: 'Fecha',
      render: (sale) => formatDateTime(fromServerDate(sale.soldAt)),
      className: 'whitespace-nowrap text-stone-600',
    },
    {
      key: 'status',
      header: 'Estado',
      render: (sale) => (
        <div className="flex flex-wrap gap-1.5">
          <SaleStatusBadge status={sale.status} />
          {sale.offline && <OfflineSaleBadge />}
          {sale.stockConflict && <ConflictBadge />}
        </div>
      ),
    },
    { key: 'seller', header: 'Vendió', render: (sale) => sale.sellerName, className: 'text-stone-600' },
    {
      key: 'total',
      header: <span className="block text-right">Total</span>,
      render: (sale) => <span className="block text-right font-black text-stone-900 tabular-nums">{formatCurrency(sale.total)}</span>,
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      render: (sale) => (
        <Button variant="ghost" onClick={() => setOpenId(sale.id)} aria-label={`Ver venta #${sale.saleNumber}`}>
          Ver
        </Button>
      ),
      className: 'text-right',
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Mi tienda"
        title="Ventas"
        description="Lo que has vendido en mostrador: resumen, historial, cancelaciones y conflictos."
        actions={
          canWrite && (
            <Link to="/vendedor/vender" className={buttonClasses({ variant: 'accent' })}>
              <ScanBarcode className="size-5" aria-hidden="true" />
              Vender
            </Link>
          )
        }
      />

      <div className="space-y-6">
        <PendingSales userId={userId} storeName={store.name} />

        <SalesSummary
          title={summaryTitle}
          data={summary.data}
          error={summary.error}
          loading={summary.loading}
          onRetry={summary.reload}
        />

        <SaleConflicts
          data={conflicts.data}
          page={conflictsPage}
          busy={conflicts.loading}
          onPageChange={(next) => updateParams({ conflictos: next > 0 ? String(next + 1) : null })}
          onOpen={setOpenId}
        />

        <Card className="overflow-hidden" aria-labelledby="history-title">
          <h2 id="history-title" className="px-4 pt-4 text-lg font-extrabold text-stone-900 sm:px-6 sm:pt-6">
            Historial
          </h2>
          <div role="search" className="grid gap-3 p-4 sm:grid-cols-3 sm:p-6">
            <Input
              type="date"
              label="Desde"
              value={from}
              max={to || undefined}
              onChange={(event) => updateParams({ desde: event.target.value, pagina: null })}
            />
            <Input
              type="date"
              label="Hasta"
              value={to}
              min={from || undefined}
              onChange={(event) => updateParams({ hasta: event.target.value, pagina: null })}
            />
            <Select
              label="Estado"
              placeholder="Todas"
              options={STATUS_OPTIONS}
              value={status}
              onChange={(event) => updateParams({ estado: event.target.value, pagina: null })}
            />
            <div className="flex flex-wrap gap-2 sm:col-span-3">
              <QuickRange label="Hoy" active={from === today && to === today} onClick={() => updateParams({ desde: today, hasta: today, pagina: null })} />
              <QuickRange
                label="Últimos 7 días"
                active={from === daysAgo(6) && to === today}
                onClick={() => updateParams({ desde: daysAgo(6), hasta: today, pagina: null })}
              />
              {hasFilters && (
                <Button variant="ghost" onClick={() => setParams({}, { replace: true })}>
                  Quitar filtros
                </Button>
              )}
            </div>
            {invalidRange && (
              <Alert tone="warning" className="sm:col-span-3">
                La fecha inicial no puede ser posterior a la final.
              </Alert>
            )}
          </div>

          {sales.error && !sales.data ? (
            <ErrorState error={sales.error} onRetry={sales.reload} className="py-8" />
          ) : !sales.data ? (
            <div className="space-y-3 px-4 pb-6 sm:px-6" aria-label="Cargando ventas">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-12" />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <EmptyState
              icon={hasFilters ? SearchX : ReceiptText}
              title={hasFilters ? 'Sin ventas con estos filtros' : 'Aún no tienes ventas'}
              description={hasFilters ? 'Prueba con otras fechas o estado.' : 'Las ventas que cobres en el punto de venta aparecerán aquí.'}
            />
          ) : (
            <>
              {sales.error && (
                <p className="px-4 pb-2 text-sm text-stone-500 sm:px-6">
                  {sales.error.offline ? 'Sin conexión: se muestra la última lista cargada.' : sales.error.message}
                </p>
              )}
              <DataTable
                caption="Ventas"
                columns={columns}
                rows={rows}
                busy={sales.loading}
                renderCard={(sale) => (
                  <button type="button" onClick={() => setOpenId(sale.id)} className="flex w-full cursor-pointer flex-col gap-1.5 text-left">
                    <span className="flex items-center justify-between gap-3">
                      <span className="font-extrabold text-stone-900">Venta #{sale.saleNumber}</span>
                      <span className="text-lg font-black text-stone-900 tabular-nums">{formatCurrency(sale.total)}</span>
                    </span>
                    <span className="text-sm text-stone-500">{formatDateTime(fromServerDate(sale.soldAt))}</span>
                    <span className="flex flex-wrap gap-1.5">
                      <SaleStatusBadge status={sale.status} />
                      {sale.offline && <OfflineSaleBadge />}
                      {sale.stockConflict && <ConflictBadge />}
                    </span>
                  </button>
                )}
              />
              <Pagination
                page={page}
                totalPages={sales.data.totalPages}
                totalElements={sales.data.totalElements}
                size={sales.data.size}
                onPageChange={(next) => updateParams({ pagina: next > 0 ? String(next + 1) : null })}
                disabled={sales.loading}
              />
            </>
          )}
        </Card>
      </div>

      <SaleDetailModal
        saleId={openId}
        storeName={store.name}
        canWrite={canWrite}
        onClose={() => setOpenId(null)}
        onCancelled={reloadAll}
      />
    </>
  )
}

function QuickRange({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={
        active
          ? 'min-h-11 cursor-pointer rounded-full bg-brand-700 px-4 text-sm font-bold text-white'
          : 'min-h-11 cursor-pointer rounded-full bg-white px-4 text-sm font-bold text-stone-700 ring-1 ring-stone-300 ring-inset hover:bg-stone-50'
      }
    >
      {label}
    </button>
  )
}

function daysAgo(days) {
  const date = new Date()
  date.setDate(date.getDate() - days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function rangeLabel(from, to) {
  const asDate = (day) => localDayBoundary(day)
  if (from && to) return from === to ? `del ${formatDate(asDate(from))}` : `del ${formatDate(asDate(from))} al ${formatDate(asDate(to))}`
  if (from) return `desde el ${formatDate(asDate(from))}`
  return `hasta el ${formatDate(asDate(to))}`
}
