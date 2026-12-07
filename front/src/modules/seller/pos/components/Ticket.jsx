import { cn } from '../../../../shared/utils/cn'
import { formatCurrency, formatDateTime } from '../../../../shared/utils/format'
import { LocalSaleBadge } from './SaleBadges'
import './ticket-print.css'

/** Recibo de una venta (ver utils/ticket). Con la clase `pos-ticket` es lo único que se imprime. */
export function Ticket({ ticket, storeName, className }) {
  return (
    <article aria-label="Ticket de venta" className={cn('pos-ticket rounded-2xl bg-cream p-4 font-mono text-sm text-stone-900 ring-1 ring-stone-900/5', className)}>
      <header className="border-b border-dashed border-stone-400 pb-2 text-center">
        {storeName && <p className="font-sans text-base font-extrabold">{storeName}</p>}
        <p>
          Folio: <strong>{ticket.folio ? `#${ticket.folio}` : 'Pendiente'}</strong>
        </p>
        <p>{formatDateTime(ticket.date)}</p>
        {ticket.state && (
          <div className="no-print mt-1.5 font-sans">
            <LocalSaleBadge state={ticket.state} />
          </div>
        )}
      </header>
      <table className="my-2 w-full">
        <caption className="sr-only">Productos</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Producto</th>
            <th scope="col">Importe</th>
          </tr>
        </thead>
        <tbody>
          {ticket.items.map((item) => (
            <tr key={item.key} className="align-top">
              <td className="py-0.5 pr-2">
                {item.quantity} × {item.name}
                <span className="block text-xs text-stone-500">{formatCurrency(item.unitPrice)} c/u</span>
              </td>
              <td className="py-0.5 text-right tabular-nums">{formatCurrency(item.subtotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="space-y-0.5 border-t border-dashed border-stone-400 pt-2">
        <Row label="TOTAL" value={formatCurrency(ticket.total)} strong />
        <Row label="Recibido" value={formatCurrency(ticket.amountReceived)} />
        <Row label="Cambio" value={formatCurrency(ticket.change)} />
      </dl>
      <p className="mt-3 text-center text-xs text-stone-500">¡Gracias por su compra!</p>
    </article>
  )
}

function Row({ label, value, strong }) {
  return (
    <div className={cn('flex justify-between gap-3', strong && 'text-base font-black')}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
