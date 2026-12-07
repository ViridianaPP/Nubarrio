import { CreditCard, FlaskConical, Lock } from 'lucide-react'
import { useState } from 'react'
import { Alert, Button, Input } from '../../../shared/components'
import { formatCurrency } from '../../../shared/utils/format'
import { formatCardNumber, formatExpiry, onlyDigits, parseExpiry, TEST_CARDS, validateCard } from '../utils/card'

const EMPTY = { cardNumber: '', holderName: '', expiry: '', cvv: '' }

/**
 * Formulario de tarjeta para el pago simulado. Los datos solo viven en el estado del componente y se
 * borran al enviar; nunca se guardan en el dispositivo.
 */
export function CardPaymentForm({ amount, onPay, disabled }) {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const setField = (name, value) => {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
  }

  const submit = async (event) => {
    event.preventDefault()
    const found = validateCard(values)
    setErrors(found)
    const [first] = Object.keys(found)
    if (first) {
      document.querySelector(`[name="${first}"]`)?.focus()
      return
    }
    setSubmitting(true)
    try {
      const approved = await onPay({ cardNumber: values.cardNumber, holderName: values.holderName, cvv: values.cvv, ...parseExpiry(values.expiry) })
      // Tras un rechazo se conservan número y nombre para corregir; el CVV siempre se vuelve a pedir.
      setValues((current) => (approved ? EMPTY : { ...current, cvv: '' }))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-4" autoComplete="on">
      <Alert tone="info" title="Entorno de pruebas: no se cobra dinero real">
        <p>Usa una de estas tarjetas con cualquier fecha futura y CVV de 3 dígitos:</p>
        <ul className="mt-2 space-y-1.5">
          {TEST_CARDS.map((card) => (
            <li key={card.number} className="flex flex-wrap items-center gap-2">
              <FlaskConical className="size-4 shrink-0" aria-hidden="true" />
              <code className="font-mono font-bold">{card.number}</code>
              <span className={card.tone === 'success' ? 'font-bold text-emerald-800' : 'font-bold text-red-800'}>
                {card.result}
              </span>
              <button
                type="button"
                className="min-h-8 cursor-pointer rounded-lg px-2 text-xs font-bold text-brand-800 underline underline-offset-2 hover:bg-white/60"
                onClick={() => setField('cardNumber', card.number)}
              >
                Usar
              </button>
            </li>
          ))}
        </ul>
      </Alert>

      <Input
        name="cardNumber"
        label="Número de tarjeta"
        required
        icon={CreditCard}
        inputMode="numeric"
        autoComplete="cc-number"
        placeholder="0000 0000 0000 0000"
        value={values.cardNumber}
        onChange={(event) => setField('cardNumber', formatCardNumber(event.target.value))}
        error={errors.cardNumber}
      />
      <Input
        name="holderName"
        label="Nombre del titular"
        required
        autoComplete="cc-name"
        placeholder="Como aparece en la tarjeta"
        value={values.holderName}
        onChange={(event) => setField('holderName', event.target.value)}
        error={errors.holderName}
        maxLength={100}
      />
      <div className="grid grid-cols-2 gap-4">
        <Input
          name="expiry"
          label="Vence (MM/AA)"
          required
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder="MM/AA"
          value={values.expiry}
          onChange={(event) => setField('expiry', formatExpiry(event.target.value))}
          error={errors.expiry}
        />
        <Input
          name="cvv"
          label="CVV"
          required
          type="password"
          inputMode="numeric"
          autoComplete="cc-csc"
          placeholder="123"
          value={values.cvv}
          onChange={(event) => setField('cvv', onlyDigits(event.target.value).slice(0, 4))}
          error={errors.cvv}
        />
      </div>
      <Button type="submit" size="lg" block icon={Lock} loading={submitting} disabled={disabled}>
        Pagar {formatCurrency(amount)}
      </Button>
      <p className="text-center text-xs text-stone-500">Nubarrio no guarda los datos de tu tarjeta.</p>
    </form>
  )
}
