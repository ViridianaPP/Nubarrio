import { Link } from 'react-router'
import { Logo, buttonClasses } from '../../shared/components'
import { cn } from '../../shared/utils/cn'

/** Plantilla común para páginas de estado (404, 403, error). */
export function StatusPage({
  standalone = true,
  code,
  icon: Icon,
  title,
  description,
  actionTo = '/',
  actionLabel = 'Ir al inicio',
  children,
}) {
  // Dentro del AppShell ya existe un <main>; fuera de él, la página lo aporta.
  const Wrapper = standalone ? 'main' : 'div'
  return (
    <Wrapper
      className={cn(
        'flex flex-col items-center justify-center px-6 text-center',
        standalone ? 'min-h-dvh py-16' : 'min-h-[60dvh] py-10',
      )}
    >
      {standalone && (
        <Link to="/" className="mb-12 rounded-xl" aria-label="Nubarrio, ir al inicio">
          <Logo />
        </Link>
      )}
      <div className="relative mb-6">
        <span className="flex size-24 items-center justify-center rounded-[2rem] bg-brand-50 text-brand-700 ring-8 ring-brand-50/60">
          <Icon className="size-11" aria-hidden="true" />
        </span>
        {code && (
          <span className="absolute -right-3 -bottom-2 rounded-full bg-accent-700 px-2.5 py-0.5 text-sm font-black text-white shadow-sm">
            {code}
          </span>
        )}
      </div>
      <h1 className="text-2xl font-extrabold text-stone-900 sm:text-3xl">{title}</h1>
      <p className="mt-2 max-w-md text-stone-600">{description}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {children ?? (
          <Link to={actionTo} className={buttonClasses()}>
            {actionLabel}
          </Link>
        )}
      </div>
    </Wrapper>
  )
}
