import { Ban, CloudOff } from 'lucide-react'
import { useState } from 'react'
import { Button, ErrorState, Modal, Spinner, Textarea } from '../../../../shared/components'
import { useOnlineStatus } from '../../../../shared/hooks/useOnlineStatus'
import { useQuery } from '../../../../shared/hooks/useQuery'
import { formatDateTime } from '../../../../shared/utils/format'
import { notifyError, notifySuccess } from '../../../../shared/utils/notify'
import { fromServerDate } from '../../utils/dates'
import { cancelSale, getSale } from '../services/saleService'
import { ticketFromSale } from '../utils/ticket'
import { ConflictBadge, OfflineSaleBadge, SaleStatusBadge } from './SaleBadges'
import { Ticket } from './Ticket'

const fetchSale = ({ id }, options) => getSale(id, options)

/** Detalle de una venta del servidor, con la opción de cancelarla (solo completadas y con conexión). */
export function SaleDetailModal({ saleId, storeName, canWrite, onClose, onCancelled }) {
  return (
    <Modal open={Boolean(saleId)} onClose={onClose} title="Detalle de la venta" size="sm">
      {saleId && <SaleDetail saleId={saleId} storeName={storeName} canWrite={canWrite} onCancelled={onCancelled} />}
    </Modal>
  )
}

function SaleDetail({ saleId, storeName, canWrite, onCancelled }) {
  const online = useOnlineStatus()
  const { data: sale, error, reload } = useQuery(fetchSale, { id: saleId })
  const [cancelling, setCancelling] = useState(false)

  if (error && !sale) return <ErrorState error={error} onRetry={reload} className="py-6" />
  if (!sale) {
    return (
      <div className="flex justify-center py-10">
        <Spinner label="Cargando venta" />
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <SaleStatusBadge status={sale.status} />
        {sale.offline && <OfflineSaleBadge />}
        {sale.stockConflict && <ConflictBadge />}
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-stone-500">Vendió</dt>
          <dd className="font-semibold text-stone-900">{sale.sellerName}</dd>
        </div>
        <div>
          <dt className="text-stone-500">Registrada en el sistema</dt>
          <dd className="font-semibold text-stone-900">{formatDateTime(fromServerDate(sale.createdAt))}</dd>
        </div>
      </dl>
      {sale.stockConflict && sale.conflictDetail && (
        <p className="rounded-xl bg-accent-50 p-3 text-sm text-accent-900 ring-1 ring-accent-200">
          <strong className="font-bold">Conflicto de stock:</strong> {sale.conflictDetail}. Se descontó solo lo disponible.
        </p>
      )}
      {sale.status === 'CANCELLED' && (
        <p className="rounded-xl bg-red-50 p-3 text-sm text-red-900 ring-1 ring-red-200">
          <strong className="font-bold">Cancelada el {formatDateTime(fromServerDate(sale.cancelledAt))}:</strong>{' '}
          {sale.cancelReason}
        </p>
      )}
      <Ticket ticket={ticketFromSale(sale)} storeName={storeName} />

      {sale.status === 'COMPLETED' && canWrite && (
        <div className="space-y-2">
          {!online && (
            <p className="flex items-center gap-2 text-sm text-stone-600">
              <CloudOff className="size-4" aria-hidden="true" />
              Cancelar una venta necesita internet.
            </p>
          )}
          <Button variant="danger-ghost" icon={Ban} onClick={() => setCancelling(true)} disabled={!online} block>
            Cancelar venta
          </Button>
        </div>
      )}

      <CancelSaleDialog
        open={cancelling}
        sale={sale}
        onClose={() => setCancelling(false)}
        onDone={() => {
          setCancelling(false)
          reload()
          onCancelled?.()
        }}
      />
    </div>
  )
}

function CancelSaleDialog({ open, sale, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    const value = reason.trim()
    if (!value) {
      setError('Escribe el motivo de la cancelación')
      return
    }
    setSaving(true)
    try {
      await cancelSale(sale.id, value)
      notifySuccess(`Venta #${sale.saleNumber} cancelada. Las piezas regresaron al inventario.`)
      setReason('')
      onDone()
    } catch (apiError) {
      if (apiError.fieldErrors?.reason) setError(apiError.fieldErrors.reason)
      else notifyError(apiError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      dismissible={!saving}
      title={`¿Cancelar la venta #${sale.saleNumber}?`}
      description="Las piezas vendidas regresarán al inventario. Esta acción no se puede deshacer."
      size="sm"
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        <Textarea
          label="Motivo"
          required
          maxLength={255}
          value={reason}
          onChange={(event) => {
            setReason(event.target.value)
            if (error) setError(null)
          }}
          error={error}
          hint="Ej. El cliente devolvió el producto."
          autoFocus
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            No cancelar
          </Button>
          <Button type="submit" variant="danger" loading={saving}>
            Cancelar venta
          </Button>
        </div>
      </form>
    </Modal>
  )
}
