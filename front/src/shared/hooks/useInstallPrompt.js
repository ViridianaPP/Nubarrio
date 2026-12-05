import { create } from 'zustand'

const DISMISS_KEY = 'nubarrio-install-dismissed-at'
const DISMISS_DAYS = 7

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true)

const wasDismissedRecently = () => {
  const dismissedAt = Number(localStorage.getItem(DISMISS_KEY))
  return Boolean(dismissedAt) && Date.now() - dismissedAt < DISMISS_DAYS * 24 * 60 * 60 * 1000
}

/**
 * Guarda el evento beforeinstallprompt. Se escucha desde que carga el módulo
 * porque el navegador puede dispararlo antes de que React termine de montar.
 */
const useInstallStore = create((set, get) => ({
  promptEvent: null,
  installed: isStandalone(),
  dismissed: typeof localStorage !== 'undefined' && wasDismissedRecently(),

  install: async () => {
    const { promptEvent } = get()
    if (!promptEvent) return false
    promptEvent.prompt()
    const { outcome } = await promptEvent.userChoice
    set({ promptEvent: null })
    return outcome === 'accepted'
  },

  dismiss: () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    set({ dismissed: true })
  },
}))

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    useInstallStore.setState({ promptEvent: event })
  })
  window.addEventListener('appinstalled', () => {
    useInstallStore.setState({ promptEvent: null, installed: true })
  })
}

/**
 * Estado de instalación de la PWA.
 * - canInstall: el navegador permite instalar y la app aún no está instalada.
 * - shouldSuggest: además, el usuario no descartó la sugerencia recientemente.
 */
export function useInstallPrompt() {
  const promptEvent = useInstallStore((state) => state.promptEvent)
  const installed = useInstallStore((state) => state.installed)
  const dismissed = useInstallStore((state) => state.dismissed)
  const install = useInstallStore((state) => state.install)
  const dismiss = useInstallStore((state) => state.dismiss)

  const canInstall = Boolean(promptEvent) && !installed
  return { canInstall, shouldSuggest: canInstall && !dismissed, installed, install, dismiss }
}
