import { PackageX, Wand2 } from 'lucide-react'
import { Button, Card } from '../../../shared/components'

/** Detalle de un pedido rechazado por existencias: lo pedido contra lo disponible, con ajuste automático. */
export function StockIssuesPanel({ issues, reason, onAdjust, adjusting }) {
  return (
    <Card role="alert" className="overflow-hidden ring-red-200">
      <div className="flex gap-3 bg-red-50 p-4 sm:p-5">
        <PackageX className="mt-0.5 size-6 shrink-0 text-red-700" aria-hidden="true" />
        <div>
          <h2 className="font-extrabold text-red-900">No pudimos confirmar tu pedido</h2>
          <p className="mt-0.5 text-sm text-red-900">
            {reason ?? 'Algunos productos ya no tienen suficientes existencias.'}
          </p>
        </div>
      </div>
      <table className="w-full text-sm">
        <caption className="sr-only">Productos sin existencias suficientes</caption>
        <thead>
          <tr className="border-b border-stone-100 text-left text-xs font-bold text-stone-500 uppercase">
            <th scope="col" className="px-4 py-2 sm:px-5">
              Producto
            </th>
            <th scope="col" className="px-2 py-2 text-right">
              Pediste
            </th>
            <th scope="col" className="px-4 py-2 text-right sm:px-5">
              Disponible
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {issues.map((issue) => (
            <tr key={issue.productId}>
              <th scope="row" className="px-4 py-2.5 text-left font-bold text-stone-900 sm:px-5">
                {issue.name}
              </th>
              <td className="px-2 py-2.5 text-right tabular-nums">{issue.requested}</td>
              <td className="px-4 py-2.5 text-right font-extrabold text-red-700 tabular-nums sm:px-5">
                {issue.available === 0 ? 'Agotado' : issue.available}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="border-t border-stone-100 p-4 sm:p-5">
        <Button icon={Wand2} block onClick={onAdjust} loading={adjusting}>
          Ajustar mi carrito a lo disponible
        </Button>
        <p className="mt-2 text-center text-xs text-stone-500">
          Los productos agotados se quitarán. Después revisa y vuelve a confirmar.
        </p>
      </div>
    </Card>
  )
}
