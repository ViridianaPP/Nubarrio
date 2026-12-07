import { ClipboardList, TriangleAlert } from 'lucide-react'
import { Link } from 'react-router'
import { Card, Pagination } from '../../../../shared/components'
import { formatCurrency, formatDateTime } from '../../../../shared/utils/format'
import { fromServerDate } from '../../utils/dates'
import { SaleStatusBadge } from './SaleBadges'

/**
 * Ventas hechas sin conexión que, al sincronizarse, no tenían existencias suficientes.
 * Solo se muestra si hay alguna.
 */
export function SaleConflicts({ data, page, onPageChange, onOpen, busy }) {
  if (!data || data.totalElements === 0) return null
  return (
    <Card className="overflow-hidden" aria-labelledby="conflicts-title">
      <div className="flex gap-3 bg-accent-50 px-4 py-4 sm:px-6">
        <TriangleAlert className="mt-0.5 size-6 shrink-0 text-accent-700" aria-hidden="true" />
        <div className="min-w-0">
          <h2 id="conflicts-title" className="text-lg font-extrabold text-accent-900">
            Conflictos de stock ({data.totalElements})
          </h2>
          <p className="mt-0.5 text-sm text-accent-900">
            Estas ventas se hicieron sin conexión y, al sincronizarse, no había suficientes piezas en el sistema. La venta
            sí quedó registrada, pero solo se descontó lo disponible: cuenta tu anaquel y corrige con un{' '}
            <Link to="/vendedor/inventario" className="inline-flex items-center gap-1 font-bold underline underline-offset-2">
              <ClipboardList className="size-4" aria-hidden="true" />
              ajuste de inventario
            </Link>
            .
          </p>
        </div>
      </div>
      <ul className={busy ? 'divide-y divide-stone-100 opacity-60' : 'divide-y divide-stone-100'}>
        {data.content.map((sale) => (
          <li key={sale.id}>
            <button
              type="button"
              onClick={() => onOpen(sale.id)}
              className="flex w-full cursor-pointer flex-col gap-1 px-4 py-3 text-left hover:bg-cream sm:px-6"
            >
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-extrabold text-stone-900">Venta #{sale.saleNumber}</span>
                <span className="text-sm text-stone-500">{formatDateTime(fromServerDate(sale.soldAt))}</span>
                <SaleStatusBadge status={sale.status} />
                <span className="ml-auto font-black text-stone-900 tabular-nums">{formatCurrency(sale.total)}</span>
              </span>
              {sale.conflictDetail && <span className="text-sm text-stone-700">{sale.conflictDetail}</span>}
            </button>
          </li>
        ))}
      </ul>
      <Pagination
        page={page}
        totalPages={data.totalPages}
        totalElements={data.totalElements}
        size={data.size}
        onPageChange={onPageChange}
        disabled={busy}
      />
    </Card>
  )
}
