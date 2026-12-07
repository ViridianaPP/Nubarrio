import { Spinner } from './Spinner'
import { buttonClasses } from './styles'

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  loading = false,
  disabled,
  type = 'button',
  icon: Icon,
  className,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses({ variant, size, block, className })}
      {...props}
    >
      {loading ? <Spinner label="Procesando" /> : Icon && <Icon className="size-5 shrink-0" aria-hidden="true" />}
      {children}
    </button>
  )
}

/** Botón solo con ícono: `label` es obligatorio para lectores de pantalla. */
export function IconButton({ icon: Icon, label, variant = 'ghost', className, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={buttonClasses({ variant, size: 'icon', className })}
      {...props}
    >
      <Icon className="size-5" aria-hidden="true" />
    </button>
  )
}
