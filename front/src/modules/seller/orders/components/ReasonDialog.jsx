import { useState } from 'react'
import { Modal, Button, Textarea } from '../../../../shared/components'
import { cn } from '../../../../shared/utils/cn'

const MIN_LENGTH = 3
const MAX_LENGTH = 500

/**
 * Pide el motivo obligatorio para rechazar o cancelar un pedido. Ofrece motivos frecuentes para
 * capturarlo con un toque. El cliente verá el motivo en su pedido.
 */
export function ReasonDialog({ open, title, description, confirmLabel, suggestions = [], loading, onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={loading ? undefined : onClose} dismissible={!loading} title={title} description={description} size="sm">
      {open && <ReasonForm confirmLabel={confirmLabel} suggestions={suggestions} loading={loading} onConfirm={onConfirm} onClose={onClose} />}
    </Modal>
  )
}

function ReasonForm({ confirmLabel, suggestions, loading, onConfirm, onClose }) {
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)

  const submit = (event) => {
    event.preventDefault()
    const value = reason.trim()
    if (value.length < MIN_LENGTH) {
      setError('Escribe el motivo; el cliente lo verá en su pedido')
      return
    }
    onConfirm(value)
  }

  return (
    <form onSubmit={submit} noValidate>
      {suggestions.length > 0 && (
        <fieldset className="mb-4">
          <legend className="mb-2 text-sm font-semibold text-stone-700">Motivos frecuentes</legend>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                aria-pressed={reason === suggestion}
                onClick={() => {
                  setReason(suggestion)
                  setError(null)
                }}
                className={cn(
                  'min-h-11 cursor-pointer rounded-full px-3.5 text-sm font-semibold ring-1 transition-colors ring-inset',
                  reason === suggestion
                    ? 'bg-brand-700 text-white ring-brand-700'
                    : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50',
                )}
              >
                {suggestion}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <Textarea
        label="Motivo"
        required
        rows={3}
        maxLength={MAX_LENGTH}
        value={reason}
        onChange={(event) => {
          setReason(event.target.value)
          if (error) setError(null)
        }}
        error={error}
        hint={`${reason.length}/${MAX_LENGTH}`}
      />
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Volver
        </Button>
        <Button type="submit" variant="danger" loading={loading}>
          {confirmLabel}
        </Button>
      </div>
    </form>
  )
}

