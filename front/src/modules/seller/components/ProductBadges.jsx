import { Badge } from '../../../shared/components'

export function StockBadge({ stock, minStock }) {
  if (stock <= 0) return <Badge tone="danger" dot>Agotado</Badge>
  if (stock <= minStock) return <Badge tone="warning" dot>Stock bajo</Badge>
  return null
}

export function ActiveBadge({ active }) {
  return active ? (
    <Badge tone="success">Activo</Badge>
  ) : (
    <Badge tone="neutral">Inactivo</Badge>
  )
}

/** "12 pzas" con aviso si incluye movimientos sin sincronizar. */
export function StockAmount({ stock, projected, className }) {
  const pending = projected !== undefined && projected !== stock
  return (
    <span className={className}>
      <span className="font-bold text-stone-900 tabular-nums">{pending ? projected : stock}</span>
      <span className="text-stone-500"> {Math.abs(pending ? projected : stock) === 1 ? 'pza' : 'pzas'}</span>
      {pending && (
        <span className="block text-xs font-semibold text-amber-800">Incluye cambios por sincronizar</span>
      )}
    </span>
  )
}
