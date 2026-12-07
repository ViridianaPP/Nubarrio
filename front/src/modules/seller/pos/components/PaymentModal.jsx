import { Banknote, CloudOff, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { Button, Modal } from '../../../../shared/components'
import { cn } from '../../../../shared/utils/cn'
import { formatCurrency } from '../../../../shared/utils/format'
import { QUICK_BILLS, fromCents, parseAmount, toCents } from '../utils/money'

/**
 * Cobro en efectivo: total, monto recibido (con billetes rápidos y "Exacto") y cambio.
 * Enter confirma cuando el monto alcanza.
 */
export function PaymentModal({ open, onClose, totalCents, units, online, stockWarning, submitting, onConfirm }) {
  return (
    <Modal open={open} onClose={submitting ? undefined : onClose} dismissible={!submitting} title="Cobrar en efectivo" size="sm">
      {open && (
        <PaymentForm
          totalCents={totalCents}
          units={units}
          online={online}
          stockWarning={stockWarning}
          submitting={submitting}
          onConfirm={onConfirm}
          onCancel={onClose}
        />
      )}
    </Modal>
  )
}

function PaymentForm({ totalCents, units, online, stockWarning, submitting, onConfirm, onCancel }) {
  const [text, setText] = useState('')
  const amount = parseAmount(text)
  const receivedCents = Number.isFinite(amount) ? toCents(amount) : null
  const enough = receivedCents !== null && receivedCents >= totalCents
  const changeCents = enough ? receivedCents - totalCents : null
  const invalid = text.trim() !== '' && receivedCents === null
  const missing = receivedCents !== null && !enough

  const submit = (event) => {
    event.preventDefault()
    if (enough && !submitting) onConfirm(fromCents(receivedCents))
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="rounded-2xl bg-brand-800 p-4 text-white">
        <p className="text-sm font-semibold text-brand-100">
          Total · {units} {units === 1 ? 'pieza' : 'piezas'}
        </p>
        <p className="text-5xl font-black tracking-tight tabular-nums">{formatCurrency(fromCents(totalCents))}</p>
      </div>

      {!online && (
        <p className="flex items-start gap-2 rounded-xl bg-stone-900 p-3 text-sm text-white">
          <CloudOff className="mt-0.5 size-5 shrink-0 text-accent-300" aria-hidden="true" />
          Sin conexión: la venta se guardará en este dispositivo y se enviará sola al volver el internet.
        </p>
      )}
      {stockWarning && (
        <p className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-200">
          <TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
          Algunos productos superan el stock guardado en el dispositivo. La venta se registrará y, si al sincronizar no
          alcanza, aparecerá como conflicto de stock.
        </p>
      )}

      <div>
        <label htmlFor="amount-received" className="text-sm font-semibold text-stone-700">
          Monto recibido
        </label>
        <div className="relative mt-1.5">
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-2xl font-bold text-stone-400">$</span>
          <input
            id="amount-received"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            placeholder="0.00"
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, 13))}
            aria-invalid={invalid || missing || undefined}
            aria-describedby="amount-help"
            className={cn(
              'block min-h-16 w-full rounded-2xl border bg-white pr-4 pl-10 text-3xl font-black text-stone-900 tabular-nums shadow-xs focus:ring-4 focus:outline-none',
              invalid || missing ? 'border-red-600 focus:ring-red-600/20' : 'border-stone-300 focus:border-brand-600 focus:ring-brand-600/20',
            )}
          />
        </div>
        <p id="amount-help" className={cn('mt-1.5 text-sm', invalid || missing ? 'font-semibold text-red-700' : 'text-stone-500')}>
          {invalid
            ? 'Escribe una cantidad válida, con máximo dos decimales.'
            : missing
              ? `Faltan ${formatCurrency(fromCents(totalCents - receivedCents))}.`
              : 'Escribe lo que te dio el cliente o toca un billete.'}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Montos rápidos">
        <QuickAmount onClick={() => setText(fromCents(totalCents).toFixed(2))} active={receivedCents === totalCents} accent>
          Exacto
        </QuickAmount>
        {QUICK_BILLS.map((bill) => (
          <QuickAmount key={bill} onClick={() => setText(String(bill))} active={receivedCents === bill * 100} disabled={bill * 100 < totalCents}>
            ${bill}
          </QuickAmount>
        ))}
      </div>

      <div className={cn('flex items-center justify-between rounded-2xl p-4 ring-1', enough ? 'bg-emerald-50 ring-emerald-200' : 'bg-cream ring-stone-900/5')}>
        <span className="flex items-center gap-2 font-bold text-stone-700">
          <Banknote className="size-5 text-emerald-700" aria-hidden="true" />
          Cambio
        </span>
        <span className="text-3xl font-black text-emerald-800 tabular-nums" aria-live="polite">
          {changeCents === null ? '—' : formatCurrency(fromCents(changeCents))}
        </span>
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onCancel} disabled={submitting}>
          Volver
        </Button>
        <Button type="submit" size="lg" className="min-h-14 sm:min-w-52" disabled={!enough} loading={submitting}>
          Confirmar venta
        </Button>
      </div>
    </form>
  )
}

function QuickAmount({ children, active, accent, disabled, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={cn(
        'min-h-12 cursor-pointer rounded-xl text-base font-extrabold ring-1 transition-colors ring-inset disabled:cursor-not-allowed disabled:opacity-40',
        active
          ? 'bg-brand-700 text-white ring-brand-700'
          : accent
            ? 'bg-accent-50 text-accent-800 ring-accent-200 hover:bg-accent-100'
            : 'bg-white text-stone-800 ring-stone-300 hover:bg-stone-50',
      )}
    >
      {children}
    </button>
  )
}
