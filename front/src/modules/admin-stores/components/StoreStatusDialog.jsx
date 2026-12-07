import { useState } from 'react'
import { ConfirmDialog, Textarea } from '../../../shared/components'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { STORE_STATUS, updateStoreStatus } from '../services/storeService'

const REASON_MAX = 255

/**
 * Confirmación para suspender (con motivo obligatorio) o reactivar una tienda.
 * Se monta de nuevo por cada tienda (usar `key`).
 */
export function StoreStatusDialog({ store, onClose, onChanged }) {
  const suspending = store.status === STORE_STATUS.ACTIVE
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  const handleConfirm = async () => {
    if (suspending && !reason.trim()) {
      setError('Escribe el motivo de la suspensión')
      document.querySelector('[name="reason"]')?.focus()
      return
    }
    setSaving(true)
    try {
      const { message, data } = await updateStoreStatus(
        store.id,
        suspending ? STORE_STATUS.SUSPENDED : STORE_STATUS.ACTIVE,
        suspending ? reason : null,
      )
      notifySuccess(message)
      onChanged(data)
    } catch (actionError) {
      if (actionError.fieldErrors?.reason) setError(actionError.fieldErrors.reason)
      notifyError(actionError)
    } finally {
      setSaving(false)
    }
  }

  return (
    <ConfirmDialog
      open
      loading={saving}
      tone={suspending ? 'danger' : 'primary'}
      title={suspending ? `¿Suspender ${store.name}?` : `¿Reactivar ${store.name}?`}
      description={
        suspending
          ? 'La tienda dejará de aparecer para los clientes y no podrá recibir pedidos. El vendedor verá el motivo.'
          : 'La tienda volverá a aparecer para los clientes y podrá recibir pedidos.'
      }
      confirmLabel={suspending ? 'Suspender' : 'Reactivar'}
      onConfirm={handleConfirm}
      onCancel={onClose}
    >
      {suspending && (
        <Textarea
          label="Motivo de la suspensión"
          name="reason"
          required
          value={reason}
          maxLength={REASON_MAX}
          placeholder="Por ejemplo: reportes de productos vencidos"
          hint={`${reason.length}/${REASON_MAX} caracteres`}
          error={error}
          onChange={(event) => {
            setReason(event.target.value)
            if (error) setError(null)
          }}
        />
      )}
    </ConfirmDialog>
  )
}
