import { CircleCheck, ShoppingBag, Store } from 'lucide-react'
import { cn } from '../../../shared/utils/cn'
import { ROLES } from '../../../shared/utils/roles'

const OPTIONS = [
  {
    value: ROLES.CUSTOMER,
    icon: ShoppingBag,
    title: 'Quiero comprar',
    description: 'Pide a las tienditas de tu barrio.',
  },
  {
    value: ROLES.SELLER,
    icon: Store,
    title: 'Tengo una tienda',
    description: 'Vende en mostrador y en línea.',
  },
]

/** Elección del tipo de cuenta en el registro (radio accesible con apariencia de tarjeta). */
export function RoleChoice({ value, onChange, error }) {
  return (
    <fieldset aria-describedby={error ? 'role-error' : undefined}>
      <legend className="mb-2 text-sm font-semibold text-stone-700">¿Cómo usarás Nubarrio?</legend>
      <div className="grid grid-cols-2 gap-3">
        {OPTIONS.map((option) => {
          const checked = value === option.value
          return (
            <label
              key={option.value}
              className={cn(
                'relative flex cursor-pointer flex-col rounded-2xl border-2 p-4 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-500',
                checked ? 'border-brand-600 bg-brand-50' : 'border-stone-200 bg-white hover:border-stone-300',
              )}
            >
              <input
                type="radio"
                name="role"
                value={option.value}
                checked={checked}
                onChange={(event) => onChange(event.target.value)}
                className="sr-only"
              />
              <span
                className={cn(
                  'mb-3 flex size-11 items-center justify-center rounded-xl',
                  checked ? 'bg-brand-700 text-white' : 'bg-cream-dark text-stone-600',
                )}
              >
                <option.icon className="size-6" aria-hidden="true" />
              </span>
              <span className="font-extrabold text-stone-900">{option.title}</span>
              <span className="mt-0.5 text-sm leading-snug text-stone-600">{option.description}</span>
              {checked && (
                <CircleCheck className="absolute top-3 right-3 size-5 text-brand-700" aria-hidden="true" />
              )}
            </label>
          )
        })}
      </div>
      {error && (
        <p id="role-error" className="mt-1.5 text-sm font-medium text-red-700">
          {error}
        </p>
      )}
    </fieldset>
  )
}
