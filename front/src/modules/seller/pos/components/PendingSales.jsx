import { CloudUpload, RefreshCw, RotateCcw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, Card, ConfirmDialog, Modal } from '../../../../shared/components'
import { useOnlineStatus } from '../../../../shared/hooks/useOnlineStatus'
import { OUTBOX_STATUS, discardEntry, retryEntry, syncNow, useOutbox } from '../../../../shared/sync'
import { formatCurrency, formatDateTime } from '../../../../shared/utils/format'
import { notifyError } from '../../../../shared/utils/notify'
import { SALE_OPERATION, localSaleState, saleUnits } from '../sync/sales'
import { ticketFromEntry } from '../utils/ticket'
import { LocalSaleBadge } from './SaleBadges'
import { Ticket } from './Ticket'

const TYPES = [SALE_OPERATION]

/**
 * Ventas hechas en este dispositivo que aún no confirma el servidor (o que rechazó).
 * Funciona sin conexión; no muestra nada si no hay.
 */
export function PendingSales({ userId, storeName }) {
  const online = useOnlineStatus()
  const { entries, pending } = useOutbox({ userId, types: TYPES })
  const [syncing, setSyncing] = useState(false)
  const [selectedId, setSelectedId] = useState(null)
  const selected = entries.find((entry) => entry.id === selectedId) ?? null
  if (entries.length === 0 && !selected) return null

  const sync = async () => {
    setSyncing(true)
    try {
      await syncNow()
    } catch (error) {
      notifyError(error)
    } finally {
      setSyncing(false)
    }
  }

  const sorted = [...entries].sort((a, b) => b.createdAt - a.createdAt)

  return (
    <Card className="overflow-hidden ring-amber-300" aria-labelledby="pending-sales-title">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h2 id="pending-sales-title" className="flex items-center gap-2 text-lg font-extrabold text-amber-950">
            <CloudUpload className="size-5 text-amber-700" aria-hidden="true" />
            En este dispositivo
          </h2>
          <p className="text-sm text-amber-900">
            {online
              ? 'Ventas guardadas que se están enviando al servidor.'
              : 'Sin conexión: estas ventas se enviarán solas al volver el internet.'}
          </p>
        </div>
        {pending.length > 0 && (
          <Button variant="secondary" icon={RefreshCw} onClick={sync} loading={syncing} disabled={!online}>
            Sincronizar ahora
          </Button>
        )}
      </div>
      <ul className="divide-y divide-stone-100">
        {sorted.map((entry) => (
          <li key={entry.id}>
            <button
              type="button"
              onClick={() => setSelectedId(entry.id)}
              className="flex min-h-16 w-full cursor-pointer flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-left hover:bg-cream sm:px-6"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-stone-900">
                  Folio pendiente · {saleUnits(entry)} {saleUnits(entry) === 1 ? 'pieza' : 'piezas'}
                </span>
                <span className="block text-sm text-stone-500">{formatDateTime(new Date(entry.meta.createdAt))}</span>
                {entry.status === OUTBOX_STATUS.REJECTED && (
                  <span className="mt-0.5 block text-sm font-semibold text-red-800">Motivo: {entry.lastError}</span>
                )}
                {entry.status === OUTBOX_STATUS.FAILED && entry.lastError && (
                  <span className="mt-0.5 block text-sm text-amber-900">Último intento: {entry.lastError}</span>
                )}
              </span>
              <LocalSaleBadge state={localSaleState(entry)} />
              <span className="w-24 text-right text-lg font-black text-stone-900 tabular-nums">{formatCurrency(entry.meta.total)}</span>
            </button>
          </li>
        ))}
      </ul>
      <LocalSaleModal entry={selected} storeName={storeName} onClose={() => setSelectedId(null)} online={online} />
    </Card>
  )
}

function LocalSaleModal({ entry, storeName, onClose, online }) {
  const [confirming, setConfirming] = useState(false)
  const rejected = entry?.status === OUTBOX_STATUS.REJECTED

  const retry = async () => {
    try {
      await retryEntry(entry.id)
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <>
      <Modal
        open={Boolean(entry) && !confirming}
        onClose={onClose}
        title="Venta en este dispositivo"
        size="sm"
        footer={
          rejected ? (
            <>
              <Button variant="danger-ghost" icon={Trash2} onClick={() => setConfirming(true)}>
                Descartar
              </Button>
              <Button icon={RotateCcw} onClick={retry} disabled={!online}>
                Reintentar
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={onClose}>
              Cerrar
            </Button>
          )
        }
      >
        {entry && (
          <div className="space-y-3">
            {rejected && (
              <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-200">
                <strong className="font-bold">Rechazada:</strong> {entry.lastError}
              </p>
            )}
            <Ticket ticket={ticketFromEntry(entry)} storeName={storeName} />
          </div>
        )}
      </Modal>
      <ConfirmDialog
        open={confirming}
        tone="danger"
        title="¿Descartar esta venta?"
        description="Se borrará de este dispositivo y no se registrará en el servidor. Hazlo solo si la venta no se realizó o ya la capturaste de nuevo."
        confirmLabel="Descartar venta"
        onCancel={() => setConfirming(false)}
        onConfirm={async () => {
          await discardEntry(entry.id)
          setConfirming(false)
          onClose()
        }}
      />
    </>
  )
}
