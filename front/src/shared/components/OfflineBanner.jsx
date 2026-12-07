import { CloudOff } from 'lucide-react'
import { useNetworkStore } from '../api/networkStatus'
import { useOnlineStatus } from '../hooks/useOnlineStatus'

/** Aviso siempre visible mientras no hay conexión (o el servidor no responde). */
export function OfflineBanner() {
  const online = useOnlineStatus()
  const browserOnline = useNetworkStore((state) => state.browserOnline)

  return (
    <div role="status" aria-live="polite">
      {!online && (
        <div className="animate-slide-down bg-stone-900 text-white">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-6">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-500/20">
              <CloudOff className="size-4.5 text-accent-300" aria-hidden="true" />
            </span>
            <p className="text-sm leading-snug">
              <strong className="font-extrabold">Estás sin conexión.</strong>{' '}
              <span className="text-stone-300">
                {browserOnline
                  ? 'No logramos comunicarnos con el servidor; seguimos intentando.'
                  : 'Puedes seguir viendo lo guardado; lo que necesite internet quedará en pausa.'}
              </span>
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
