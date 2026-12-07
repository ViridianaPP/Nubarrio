import { Card } from '../../../shared/components'

/** Tarjeta de los formularios de acceso, con título y pie. */
export function AuthCard({ title, description, footer, children }) {
  return (
    <>
      <div className="mb-6 text-center lg:text-left">
        <h1 className="text-3xl font-black tracking-tight text-stone-900">{title}</h1>
        {description && <p className="mt-2 text-stone-600">{description}</p>}
      </div>
      <Card className="p-5 sm:p-7">{children}</Card>
      {footer && <p className="mt-6 text-center text-stone-600">{footer}</p>}
    </>
  )
}
