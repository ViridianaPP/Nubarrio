import { cn } from '../utils/cn'

/**
 * Tabla responsiva: en escritorio (md+) muestra una tabla; en móvil, una lista de
 * tarjetas generada con `renderCard`. `columns`: [{ key, header, render, className }].
 */
export function DataTable({ columns, rows, rowKey = 'id', renderCard, caption, busy = false }) {
  return (
    <div aria-busy={busy || undefined} className={cn('transition-opacity', busy && 'opacity-60')}>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr className="border-b border-stone-200 text-xs font-bold tracking-wide text-stone-500 uppercase">
              {columns.map((column) => (
                <th key={column.key} scope="col" className={cn('px-4 py-3 first:pl-6 last:pr-6', column.className)}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((row) => (
              <tr key={row[rowKey]} className="transition-colors hover:bg-cream">
                {columns.map((column) => (
                  <td key={column.key} className={cn('px-4 py-3 align-middle first:pl-6 last:pr-6', column.className)}>
                    {column.render ? column.render(row) : row[column.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-stone-100 md:hidden" aria-label={caption}>
        {rows.map((row) => (
          <li key={row[rowKey]} className="px-4 py-4">
            {renderCard(row)}
          </li>
        ))}
      </ul>
    </div>
  )
}
