import { Badge } from '../../../shared/components'
import { ROLE_LABELS } from '../../../shared/utils/roles'

function greeting(date = new Date()) {
  const hour = date.getHours()
  if (hour >= 5 && hour < 12) return 'Buenos días'
  if (hour >= 12 && hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

/** Bienvenida con el nombre y el rol del usuario. */
export function WelcomeHero({ user, message }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-brand-800 text-white shadow-card">
      <div className="awning" aria-hidden="true" />
      <svg
        className="pointer-events-none absolute -right-10 -bottom-6 w-64 text-white opacity-[0.08] sm:w-80"
        viewBox="0 0 64 40"
        fill="currentColor"
        aria-hidden="true"
      >
        <circle cx="18" cy="24" r="12" />
        <circle cx="34" cy="16" r="16" />
        <circle cx="50" cy="26" r="11" />
        <rect x="18" y="22" width="32" height="15" />
      </svg>
      <div className="relative px-6 pt-6 pb-8 sm:px-8 sm:pt-8 sm:pb-10">
        <Badge tone="accent" className="bg-accent-100">
          {ROLE_LABELS[user?.role]}
        </Badge>
        <h1 className="mt-3 text-2xl font-black tracking-tight sm:text-4xl">
          {greeting()}, {user?.name}
        </h1>
        <p className="mt-2 max-w-xl text-brand-100 sm:text-lg">{message}</p>
      </div>
    </section>
  )
}
