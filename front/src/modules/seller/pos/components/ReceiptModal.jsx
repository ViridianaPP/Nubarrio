import { Plus, Printer } from 'lucide-react'
import { Button, Modal } from '../../../../shared/components'
import { useLiveQuery } from '../../../../shared/hooks/useLiveQuery'
import { getSyncDb } from '../../../../shared/sync'
import { formatCurrency } from '../../../../shared/utils/format'
import { LOCAL_SALE_STATE } from '../sync/sales'
import { ticketFromEntry } from '../utils/ticket'
import { Ticket } from './Ticket'

const MESSAGES = {
  [LOCAL_SALE_STATE.PENDING]: 'La venta quedó guardada en este dispositivo. Se enviará sola cuando haya internet.',
  [LOCAL_SALE_STATE.SYNCED]: 'Venta registrada.',
  [LOCAL_SALE_STATE.CONFLICT]: 'Venta registrada, pero el servidor no tenía stock suficiente. Revisa los conflictos en Ventas.',
  [LOCAL_SALE_STATE.REJECTED]: 'El servidor rechazó esta venta. Revísala en Ventas.',
}

/** Recibo tras cobrar. Se actualiza solo cuando la venta pendiente se sincroniza. */
export function ReceiptModal({ saleId, storeName, onNewSale }) {
  const entry = useLiveQuery(() => (saleId ? getSyncDb().outbox.get(saleId) : undefined), [saleId])
  const ticket = entry ? ticketFromEntry(entry) : null

  return (
    <Modal
      open={Boolean(saleId)}
      onClose={onNewSale}
      title={ticket ? `Cambio: ${formatCurrency(ticket.change)}` : 'Venta registrada'}
      description={ticket ? MESSAGES[ticket.state] : undefined}
      size="sm"
      footer={
        <>
          <Button variant="secondary" icon={Printer} onClick={() => window.print()} disabled={!ticket}>
            Imprimir
          </Button>
          <Button icon={Plus} onClick={onNewSale} autoFocus>
            Nueva venta
          </Button>
        </>
      }
    >
      {ticket && <Ticket ticket={ticket} storeName={storeName} />}
    </Modal>
  )
}
