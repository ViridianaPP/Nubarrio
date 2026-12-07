import { BellOff, BellRing, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Alert, Badge, Button, Card, IconButton } from '../../../shared/components'
import { notifyError } from '../../../shared/utils/notify'
import { usePushSubscription } from '../hooks/usePushSubscription'

const EXPLANATIONS = {
  unsupported:
    'Este navegador no admite notificaciones push. En iPhone, agrega Nubarrio a tu pantalla de inicio (Compartir → Agregar a inicio) y ábrela desde ahí.',
  disabled: 'Las notificaciones push no están disponibles por ahora. Seguirás viendo tus avisos en la campana.',
  denied:
    'Bloqueaste las notificaciones para este sitio. Para activarlas, permítelas en la configuración del sitio de tu navegador y vuelve aquí.',
  unknown: 'Conéctate a internet para revisar o cambiar las notificaciones de este dispositivo.',
}

const showError = (error) =>
  error?.status !== undefined ? notifyError(error) : toast.error(error?.message || 'No se pudieron cambiar las notificaciones')

/** Sección del perfil para activar o desactivar las notificaciones push en este dispositivo. */
export function PushSettings() {
  const { status, busy, online, enable, disable } = usePushSubscription()

  const handleEnable = () =>
    enable()
      .then(() => toast.success('Notificaciones activadas', { description: 'Te avisaremos aunque la app esté cerrada.' }))
      .catch(showError)
  const handleDisable = () =>
    disable()
      .then(() => toast.success('Notificaciones desactivadas en este dispositivo'))
      .catch(showError)

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-stone-900">Notificaciones en este dispositivo</h2>
          <p className="mt-0.5 text-sm text-stone-600">
            Recibe avisos de tus pedidos y de tu tienda aunque no tengas la app abierta.
          </p>
        </div>
        {status === 'on' && <Badge tone="success">Activadas</Badge>}
        {status === 'off' && <Badge>Desactivadas</Badge>}
      </div>

      {EXPLANATIONS[status] ? (
        <Alert tone={status === 'denied' ? 'warning' : 'info'}>{EXPLANATIONS[status]}</Alert>
      ) : status === 'checking' ? (
        <p className="text-sm text-stone-500" role="status">
          Revisando…
        </p>
      ) : status === 'on' ? (
        <Button variant="secondary" icon={BellOff} loading={busy} disabled={!online} onClick={handleDisable}>
          Desactivar notificaciones
        </Button>
      ) : (
        <Button icon={BellRing} loading={busy} disabled={!online} onClick={handleEnable}>
          Activar notificaciones
        </Button>
      )}
    </Card>
  )
}

const DISMISS_KEY = 'nubarrio-push-prompt-dismissed'

/**
 * Invitación discreta para activar los avisos push, dentro de la lista de notificaciones.
 * Solo aparece si se pueden activar y aún no se activaron; se puede descartar.
 */
export function PushPrompt({ className }) {
  const { status, busy, enable } = usePushSubscription()
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1')

  if (dismissed || status !== 'off') return null

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1')
    setDismissed(true)
  }

  return (
    <div className={className}>
      <div className="flex items-start gap-3 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-200 ring-inset">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700">
          <BellRing className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-brand-950">¿Te avisamos aunque la app esté cerrada?</p>
          <p className="mt-0.5 text-sm text-brand-900">Activa las notificaciones para enterarte al momento de tus pedidos.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              icon={BellRing}
              loading={busy}
              onClick={() =>
                enable()
                  .then(() => toast.success('Notificaciones activadas'))
                  .catch(showError)
              }
            >
              Activar
            </Button>
            <Button variant="ghost" onClick={dismiss}>
              Ahora no
            </Button>
          </div>
        </div>
        <IconButton icon={X} label="Cerrar aviso" className="-mt-1 -mr-1" onClick={dismiss} />
      </div>
    </div>
  )
}
