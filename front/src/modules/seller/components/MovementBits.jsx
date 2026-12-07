import { Badge } from '../../../shared/components'
import { cn } from '../../../shared/utils/cn'
import { MOVEMENT_TYPES } from '../utils/labels'

export function MovementTypeBadge({ type }) {
  const config = MOVEMENT_TYPES[type] ?? { label: type, tone: 'neutral' }
  return <Badge tone={config.tone}>{config.label}</Badge>
}

/** "+5" / "−3" con el stock resultante. */
export function MovementQuantity({ movement, className }) {
  const positive = movement.quantity > 0
  return (
    <div className={cn('shrink-0 text-right', className)}>
      <p
        className={cn(
          'text-lg font-black tabular-nums',
          positive ? 'text-emerald-700' : movement.quantity < 0 ? 'text-red-700' : 'text-stone-600',
        )}
      >
        {positive ? '+' : movement.quantity < 0 ? '−' : ''}
        {Math.abs(movement.quantity)}
      </p>
      <p className="text-xs whitespace-nowrap text-stone-500 tabular-nums">
        {movement.previousStock} → {movement.newStock}
      </p>
    </div>
  )
}
