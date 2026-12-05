import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Badge } from '../../../shared/components'
import { cn } from '../../../shared/utils/cn'

/** Acceso a una sección. Sin `to`, se muestra como "Próximamente". */
export function FeatureCard({ icon: Icon, title, description, to }) {
  const available = Boolean(to)
  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span
          className={cn(
            'flex size-12 items-center justify-center rounded-2xl',
            available ? 'bg-brand-700 text-white' : 'bg-cream-dark text-stone-500',
          )}
        >
          <Icon className="size-6" aria-hidden="true" />
        </span>
        {available ? (
          <ArrowRight
            className="size-5 text-brand-700 transition-transform group-hover:translate-x-1"
            aria-hidden="true"
          />
        ) : (
          <Badge>Próximamente</Badge>
        )}
      </div>
      <h3 className={cn('mt-4 text-lg font-extrabold', available ? 'text-stone-900' : 'text-stone-600')}>{title}</h3>
      <p className="mt-1 text-sm text-stone-600">{description}</p>
    </>
  )

  const base = 'group block h-full rounded-2xl p-5 ring-1 transition'
  if (!available) {
    return <div className={cn(base, 'bg-white/60 ring-stone-900/5')}>{content}</div>
  }
  return (
    <Link to={to} className={cn(base, 'bg-white shadow-card ring-stone-900/5 hover:-translate-y-0.5 hover:ring-brand-300')}>
      {content}
    </Link>
  )
}

export function FeatureGrid({ title, children }) {
  return (
    <section className="mt-8" aria-labelledby="feature-grid-title">
      <h2 id="feature-grid-title" className="mb-4 text-lg font-extrabold text-stone-900">
        {title}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  )
}
