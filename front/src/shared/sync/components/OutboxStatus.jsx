import { CloudUpload, RefreshCw, Trash2, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useOnlineStatus } from '../../hooks/useOnlineStatus'
import { useOutbox } from '../hooks'
import { OUTBOX_STATUS, describeEntry, discardEntry, syncNow } from '../outbox'
import { cn } from '../../utils/cn'
import { formatDateTime } from '../../utils/format'
import { notifyError } from '../../utils/notify'
import { Badge } from '../../components/Badge'
import { Button } from '../../components/Button'
import { Modal } from '../../components/Modal'

const STATUS_BADGE = {
  [OUTBOX_STATUS.PENDING]: { tone: 'warning', label: 'Pendiente' },
  [OUTBOX_STATUS.SYNCING]: { tone: 'info', label: 'Enviando' },
  [OUTBOX_STATUS.FAILED]: { tone: 'warning', label: 'Reintentando' },
  [OUTBOX_STATUS.REJECTED]: { tone: 'danger', label: 'Rechazada' },
}

const plural = (count, one, many) => `${count} ${count === 1 ? one : many}`

/**
 * Indicador de operaciones guardadas en el dispositivo que faltan por enviar (outbox).
 * No muestra nada si no hay pendientes ni rechazadas. Al tocarlo abre el detalle, con
 * "Sincronizar ahora" y la opción de descartar las rechazadas.
 *
 * @param {object} props
 * @param {number|string} props.userId Usuario dueño de las operaciones.
 * @param {string[]} [props.types] Tipos de operación a mostrar (por defecto, todos).
 */
export function OutboxStatus({ userId, types, className }) {
  const online = useOnlineStatus()
  const { entries, pending, rejected } = useOutbox({ userId, types })
  const [open, setOpen] = useState(false)
  const [syncing, setSyncing] = useState(false)

  if (entries.length === 0 && !open) return null

  const handleSync = async () => {
    setSyncing(true)
    try {
      await syncNow()
    } catch (error) {
      notifyError(error)
    } finally {
      setSyncing(false)
    }
  }

  return (
    <>
      <div className={cn('flex flex-wrap gap-2', className)} role="status" aria-live="polite">
        {pending.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-amber-50 px-4 text-sm font-bold text-amber-950 ring-1 ring-amber-300 ring-inset hover:bg-amber-100"
          >
            <CloudUpload className="size-4.5 shrink-0 text-amber-700" aria-hidden="true" />
            {plural(pending.length, 'pendiente por sincronizar', 'pendientes por sincronizar')}
            {!online && <span className="font-semibold text-amber-800">· sin conexión</span>}
          </button>
        )}
        {rejected.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-red-50 px-4 text-sm font-bold text-red-900 ring-1 ring-red-300 ring-inset hover:bg-red-100"
          >
            <TriangleAlert className="size-4.5 shrink-0 text-red-700" aria-hidden="true" />
            {plural(rejected.length, 'operación rechazada', 'operaciones rechazadas')}
          </button>
        )}
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Cambios por sincronizar"
        description={
          online
            ? 'Estas operaciones se guardaron en este dispositivo y se envían automáticamente.'
            : 'Estás sin conexión. Se enviarán solas cuando vuelvas a estar en línea.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Cerrar
            </Button>
            <Button icon={RefreshCw} onClick={handleSync} loading={syncing} disabled={!online || pending.length === 0}>
              Sincronizar ahora
            </Button>
          </>
        }
      >
        {entries.length === 0 ? (
          <p className="py-6 text-center font-semibold text-emerald-800">Todo está sincronizado.</p>
        ) : (
          <ul className="divide-y divide-stone-100">
            {entries.map((entry) => {
              const badge = STATUS_BADGE[entry.status] ?? STATUS_BADGE.PENDING
              return (
                <li key={entry.id} className="flex flex-col gap-1.5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-bold text-stone-900">{describeEntry(entry)}</p>
                    <Badge tone={badge.tone}>{badge.label}</Badge>
                  </div>
                  <p className="text-xs text-stone-500">Registrada el {formatDateTime(new Date(entry.createdAt))}</p>
                  {entry.status === OUTBOX_STATUS.REJECTED && (
                    <div className="flex items-start justify-between gap-3 rounded-xl bg-red-50 p-3 text-sm text-red-900">
                      <p>
                        <strong className="font-bold">Motivo:</strong> {entry.lastError}
                      </p>
                      <Button
                        variant="danger-ghost"
                        icon={Trash2}
                        className="-my-2 shrink-0"
                        onClick={() => discardEntry(entry.id)}
                      >
                        Descartar
                      </Button>
                    </div>
                  )}
                  {entry.status === OUTBOX_STATUS.FAILED && entry.lastError && (
                    <p className="text-sm text-amber-900">Último intento: {entry.lastError}</p>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Modal>
    </>
  )
}
