import { ArrowRight, CloudOff, ScanBarcode } from 'lucide-react'
import { Link } from 'react-router'
import { Card, Skeleton, buttonClasses } from '../../../../shared/components'
import { useOnlineStatus } from '../../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../../shared/hooks/useQuery'
import { formatCurrency, formatNumber } from '../../../../shared/utils/format'
import { localDayBoundary, toServerDateTime } from '../../utils/dates'
import { getSalesSummary } from '../services/saleService'
import { channelBreakdown } from '../utils/summary'

const todayRange = () => {
  const now = new Date()
  const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  return { from: toServerDateTime(localDayBoundary(key)), to: toServerDateTime(localDayBoundary(key, true)) }
}

/** Ventas de hoy (con conexión) y acceso directo al punto de venta. */
export function TodaySalesCard({ canSell = true }) {
  const online = useOnlineStatus()
  return (
    <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:p-6">
      <div className="min-w-0 flex-1">
        <h2 className="text-lg font-extrabold text-stone-900">Ventas de hoy</h2>
        {online ? <TodayFigures /> : (
          <p className="mt-1 flex items-center gap-2 text-sm text-stone-600">
            <CloudOff className="size-4" aria-hidden="true" />
            Sin conexión. Puedes seguir vendiendo: las ventas se guardan en el dispositivo.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Link to="/vendedor/ventas" className={buttonClasses({ variant: 'secondary' })}>
          Ver ventas
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
        {canSell && (
          <Link to="/vendedor/vender" className={buttonClasses({ variant: 'accent', size: 'lg' })}>
            <ScanBarcode className="size-5" aria-hidden="true" />
            Vender
          </Link>
        )}
      </div>
    </Card>
  )
}

function TodayFigures() {
  const { data, error } = useQuery(getSalesSummary, todayRange())
  if (error && !data) return <p className="mt-1 text-sm text-stone-600">No pudimos cargar las ventas de hoy.</p>
  if (!data) return <Skeleton className="mt-2 h-10 w-48" />
  return (
    <p className="mt-1 flex flex-wrap items-baseline gap-x-3">
      <span className="text-3xl font-black tracking-tight text-stone-900 tabular-nums">{formatCurrency(data.totalSold)}</span>
      <span className="text-sm text-stone-600">
        {formatNumber(data.salesCount)} {data.salesCount === 1 ? 'venta' : 'ventas'} · ticket promedio {formatCurrency(data.averageTicket)}
      </span>
      {data.salesCount > 0 && <span className="w-full text-sm text-stone-500">{channelBreakdown(data)}</span>}
    </p>
  )
}
