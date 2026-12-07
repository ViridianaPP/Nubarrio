import { cn } from '../utils/cn'

const AWNING_STRIPES = [14, 21.4, 28.8, 36.2, 43.6]

/** Marca de Nubarrio: una nube con toldo de tiendita. Es la misma figura de public/logo.svg. */
export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 64 64" className={cn('size-10', className)} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="16" fill="#186256" />
      <g fill="#fff">
        <circle cx="22" cy="33" r="9" />
        <circle cx="33" cy="26" r="12" />
        <circle cx="43" cy="34" r="8" />
        <rect x="22" y="30" width="21" height="12" />
      </g>
      {AWNING_STRIPES.map((x, index) => (
        <g key={x} fill={index % 2 === 0 ? '#f25f13' : '#ffd0a8'}>
          <rect x={x} y="41" width="7.4" height="5" />
          <circle cx={x + 3.7} cy="46" r="3.7" />
        </g>
      ))}
    </svg>
  )
}

export function Logo({ className, markClassName, light = false }) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark className={markClassName} />
      <span className={cn('text-xl font-black tracking-tight', light ? 'text-white' : 'text-brand-800')}>
        Nubarrio
      </span>
    </span>
  )
}
