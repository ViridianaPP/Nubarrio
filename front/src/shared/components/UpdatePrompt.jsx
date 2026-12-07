import { RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { toast } from 'sonner'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from './Button'

const UPDATE_CHECK_MS = 60 * 60 * 1000

/**
 * Registra el service worker. Avisa cuando la app ya funciona sin conexión y
 * cuando hay una nueva versión lista para instalarse.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      // Revisa cada hora si hay una versión nueva publicada.
      setInterval(() => {
        if (navigator.onLine) registration.update()
      }, UPDATE_CHECK_MS)
    },
  })

  useEffect(() => {
    if (!offlineReady) return
    toast.success('Nubarrio ya funciona sin conexión', { id: 'offline-ready' })
    setOfflineReady(false)
  }, [offlineReady, setOfflineReady])

  if (!needRefresh) return null

  return (
    <section
      role="alert"
      aria-labelledby="update-title"
      className="pointer-events-auto animate-pop-in rounded-2xl bg-brand-900 p-4 text-white shadow-pop"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
          <RefreshCw className="size-5 text-accent-200" aria-hidden="true" />
        </span>
        <div>
          <h2 id="update-title" className="font-extrabold">
            Nueva versión disponible
          </h2>
          <p className="mt-0.5 text-sm text-brand-100">Actualiza para tener las últimas mejoras.</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="accent" className="flex-1" onClick={() => updateServiceWorker(true)}>
          Actualizar
        </Button>
        <Button variant="ghost" className="text-white hover:bg-white/10" onClick={() => setNeedRefresh(false)}>
          Después
        </Button>
      </div>
    </section>
  )
}
