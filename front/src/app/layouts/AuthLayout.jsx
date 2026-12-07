import { QrCode, ShoppingBasket, Truck } from 'lucide-react'
import { Outlet } from 'react-router'
import { Logo, OfflineBanner } from '../../shared/components'

const HIGHLIGHTS = [
  { icon: ShoppingBasket, text: 'Vende en mostrador aunque se vaya el internet.' },
  { icon: Truck, text: 'Recibe pedidos para recoger o a domicilio.' },
  { icon: QrCode, text: 'Entrega segura con código QR.' },
]

export function AuthLayout() {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden flex-col overflow-hidden bg-brand-800 text-white lg:flex">
        <div className="awning" aria-hidden="true" />
        <Clouds />
        <div className="relative flex flex-1 flex-col justify-between p-12 xl:p-16">
          <Logo light markClassName="size-12" />
          <div className="max-w-md">
            <h2 className="text-4xl leading-tight font-black tracking-tight xl:text-5xl">
              Las tienditas de tu barrio, ahora en tu bolsillo.
            </h2>
            <ul className="mt-8 space-y-4">
              {HIGHLIGHTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-lg text-brand-50">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                    <Icon className="size-5 text-accent-200" aria-hidden="true" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-sm text-brand-200">Hecho con cariño para el comercio de barrio.</p>
        </div>
      </aside>

      <div className="flex min-h-dvh flex-col">
        <div className="sticky top-0 z-40">
          <OfflineBanner />
        </div>
        <header className="lg:hidden">
          <div className="awning" aria-hidden="true" />
          <div className="flex justify-center px-5 pt-6">
            <Logo />
          </div>
        </header>
        <main id="contenido" className="flex flex-1 items-start justify-center px-5 py-8 sm:items-center sm:py-12">
          <div className="w-full max-w-md animate-pop-in">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

function Clouds() {
  return (
    <svg
      className="pointer-events-none absolute -right-24 bottom-24 w-[34rem] text-white opacity-[0.07]"
      viewBox="0 0 64 40"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="18" cy="24" r="12" />
      <circle cx="34" cy="16" r="16" />
      <circle cx="50" cy="26" r="11" />
      <rect x="18" y="22" width="32" height="15" />
    </svg>
  )
}
