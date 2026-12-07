import { InstallPrompt } from './InstallPrompt'
import { UpdatePrompt } from './UpdatePrompt'

/** Zona flotante para los avisos de la PWA; en móvil queda sobre la barra inferior. */
export function PwaPrompts() {
  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col gap-3 sm:inset-x-auto sm:right-6 sm:w-96 lg:bottom-6">
      <UpdatePrompt />
      <InstallPrompt />
    </div>
  )
}
