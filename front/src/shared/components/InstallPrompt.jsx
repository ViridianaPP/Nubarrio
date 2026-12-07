import { Download, X } from 'lucide-react'
import { useInstallPrompt } from '../hooks/useInstallPrompt'
import { Button, IconButton } from './Button'
import { LogoMark } from './Logo'

/** Sugerencia para instalar Nubarrio como app (solo si el navegador lo permite). */
export function InstallPrompt() {
  const { shouldSuggest, install, dismiss } = useInstallPrompt()
  if (!shouldSuggest) return null

  return (
    <section
      aria-labelledby="install-title"
      className="pointer-events-auto animate-pop-in rounded-2xl bg-white p-4 shadow-pop ring-1 ring-stone-900/10"
    >
      <div className="flex items-start gap-3">
        <LogoMark className="size-12 shrink-0" />
        <div className="min-w-0 flex-1">
          <h2 id="install-title" className="font-extrabold text-stone-900">
            Instala Nubarrio
          </h2>
          <p className="mt-0.5 text-sm text-stone-600">Ábrela como app y úsala aunque se vaya el internet.</p>
        </div>
        <IconButton icon={X} label="Ahora no" onClick={dismiss} className="-mt-2 -mr-2" />
      </div>
      <Button icon={Download} block className="mt-3" onClick={install}>
        Instalar app
      </Button>
    </section>
  )
}
