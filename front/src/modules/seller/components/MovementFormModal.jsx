import { ArrowDownToLine, ArrowUpFromLine, ClipboardCheck, ScanBarcode, Search } from 'lucide-react'
import { useId, useState } from 'react'
import { toast } from 'sonner'
import { Alert, Button, IconButton, Input, Modal, Scanner } from '../../../shared/components'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useLiveQuery } from '../../../shared/hooks/useLiveQuery'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { OUTBOX_STATUS, discardEntry, useOutbox } from '../../../shared/sync'
import { cn } from '../../../shared/utils/cn'
import { notifyError } from '../../../shared/utils/notify'
import { useSeller } from '../hooks/sellerContext'
import { queryCachedProducts } from '../services/productCache'
import { lookupByBarcode, validateBarcode } from '../services/productLookup'
import { MOVEMENT_OPERATION, projectStock, registerManualMovement } from '../sync/inventoryMovements'
import { MANUAL_MOVEMENTS } from '../utils/labels'
import { ProductThumb } from './ProductThumb'
import { TextArea } from './TextArea'

const ICONS = { ENTRY: ArrowDownToLine, EXIT: ArrowUpFromLine, ADJUSTMENT: ClipboardCheck }
const INTEGER_REGEX = /^\d{1,9}$/

const omit = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key))

/**
 * Registro de un movimiento manual de inventario (entrada, salida o ajuste por conteo).
 * Funciona sin conexión: se guarda en la outbox y se envía al volver la red.
 * Si no recibe `product`, permite buscarlo o escanearlo.
 */
export function MovementFormModal({
  product: initialProduct,
  lockProduct = Boolean(initialProduct),
  initialType = 'ENTRY',
  onClose,
  onDone,
}) {
  const formId = useId()
  const online = useOnlineStatus()
  const { userId, store } = useSeller()
  const { entries } = useOutbox({ userId, types: [MOVEMENT_OPERATION] })
  const [product, setProduct] = useState(initialProduct ?? null)
  const [type, setType] = useState(initialType)
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const current = product ? projectStock(product, entries) : 0
  const amount = INTEGER_REGEX.test(quantity) ? Number(quantity) : null
  const resulting = amount === null ? null : type === 'ENTRY' ? current + amount : type === 'EXIT' ? current - amount : amount

  const validate = () => {
    const found = {}
    if (!product) found.product = 'Elige un producto'
    if (amount === null) found.quantity = 'Escribe un número entero'
    else if (type !== 'ADJUSTMENT' && amount <= 0) found.quantity = 'La cantidad debe ser mayor a 0'
    else if (type === 'EXIT' && amount > current) found.quantity = `Solo hay ${current} en stock`
    else if (type === 'ADJUSTMENT' && amount === current) found.quantity = 'El conteo es igual al stock actual'
    if (reason.length > 255) found.reason = 'El motivo no debe exceder 255 caracteres'
    return found
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return
    setSubmitting(true)
    try {
      const { entry, queued } = await registerManualMovement({
        product,
        type,
        quantity: amount,
        reason,
        userId,
        storeId: store?.id,
      })
      if (entry.status === OUTBOX_STATUS.REJECTED) {
        // Rechazo inmediato (con conexión): se muestra aquí y no se deja en la bandeja.
        await discardEntry(entry.id)
        setErrors({ form: entry.lastError })
        return
      }
      if (queued) {
        toast.info('Movimiento guardado en este dispositivo', {
          description: 'Se enviará automáticamente cuando vuelva la conexión.',
        })
      } else {
        const newStock = entry.result?.movement?.newStock
        toast.success('Movimiento registrado', {
          description: newStock !== undefined ? `${product.name}: ${newStock} en stock.` : undefined,
        })
      }
      onDone?.(entry)
      onClose()
    } catch (error) {
      notifyError(error)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      onClose={submitting ? undefined : onClose}
      dismissible={!submitting}
      title="Registrar movimiento"
      description="Entradas de mercancía, salidas por merma o un ajuste después de contar."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={submitting}>
            {online ? 'Registrar' : 'Guardar sin conexión'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-5">
        {errors.form && (
          <Alert tone="error" title="No se registró el movimiento">
            {errors.form}
          </Alert>
        )}
        {!online && (
          <Alert tone="warning">
            Estás sin conexión. El movimiento se guardará en este dispositivo y se enviará solo al volver la red.
          </Alert>
        )}

        {product ? (
          <div className="flex items-center gap-3 rounded-2xl bg-cream p-3 ring-1 ring-stone-900/5">
            <ProductThumb product={product} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold text-stone-900">{product.name}</p>
              <p className="text-sm text-stone-600">
                Stock actual: <strong className="text-stone-900 tabular-nums">{current}</strong>
                {current !== product.stock && ' (con cambios por sincronizar)'}
              </p>
            </div>
            {!lockProduct && (
              <Button variant="ghost" onClick={() => setProduct(null)}>
                Cambiar
              </Button>
            )}
          </div>
        ) : (
          <ProductPicker
            error={errors.product}
            onSelect={(selected) => {
              setProduct(selected)
              setErrors((current) => omit(current, 'product'))
            }}
          />
        )}

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-stone-700">Tipo de movimiento</legend>
          <div className="grid grid-cols-3 gap-2">
            {MANUAL_MOVEMENTS.map((option) => {
              const Icon = ICONS[option.value]
              const selected = type === option.value
              return (
                <label
                  key={option.value}
                  className={cn(
                    'flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl p-2 text-center text-sm font-bold ring-1 ring-inset transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent-500',
                    selected ? 'bg-brand-700 text-white ring-brand-700' : 'bg-white text-stone-700 ring-stone-300 hover:bg-stone-50',
                  )}
                >
                  <input
                    type="radio"
                    name="type"
                    value={option.value}
                    checked={selected}
                    onChange={() => {
                      setType(option.value)
                      setErrors((current) => omit(current, 'quantity'))
                    }}
                    className="sr-only"
                  />
                  <Icon className="size-5" aria-hidden="true" />
                  {option.label}
                </label>
              )
            })}
          </div>
          <p className="mt-2 text-sm text-stone-600">{MANUAL_MOVEMENTS.find((option) => option.value === type)?.description}</p>
        </fieldset>

        <Input
          label={type === 'ADJUSTMENT' ? 'Conteo físico (total de piezas)' : 'Cantidad de piezas'}
          name="quantity"
          inputMode="numeric"
          value={quantity}
          onChange={(event) => {
            if (/^\d{0,9}$/.test(event.target.value)) setQuantity(event.target.value)
            if (errors.quantity) setErrors((current) => omit(current, 'quantity'))
          }}
          error={errors.quantity}
          hint={product && resulting !== null && resulting >= 0 ? `Quedarán ${resulting} en stock.` : undefined}
          required
        />
        <TextArea
          label="Motivo (opcional)"
          name="reason"
          rows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          error={errors.reason}
          maxLength={255}
          placeholder={type === 'EXIT' ? 'Ej. Producto caducado' : type === 'ENTRY' ? 'Ej. Compra al proveedor' : 'Ej. Conteo de fin de mes'}
        />
      </form>
    </Modal>
  )
}

function ProductPicker({ error, onSelect }) {
  const [term, setTerm] = useState('')
  const [scanning, setScanning] = useState(false)
  const search = useDebounce(term, 200)
  const results = useLiveQuery(
    async () => (search.trim() ? (await queryCachedProducts({ search })).slice(0, 6) : []),
    [search],
    [],
  )

  const handleDetect = async (code) => {
    setScanning(false)
    try {
      const { product } = await lookupByBarcode(code)
      if (product) onSelect(product)
      else toast.info(`No encontramos un producto con el código ${code}`)
    } catch (lookupError) {
      notifyError(lookupError)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2">
        <Input
          label="Producto"
          type="search"
          icon={Search}
          className="flex-1"
          placeholder="Busca por nombre o código"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          error={error}
          autoComplete="off"
          required
        />
        <IconButton
          icon={ScanBarcode}
          label="Escanear código del producto"
          variant="secondary"
          className="mt-[1.625rem]"
          onClick={() => setScanning(true)}
        />
      </div>
      {search.trim() && (
        <ul className="max-h-64 divide-y divide-stone-100 overflow-y-auto rounded-xl ring-1 ring-stone-900/10" aria-label="Resultados">
          {results?.length === 0 ? (
            <li className="px-4 py-3 text-sm text-stone-600">Sin resultados para “{search}”.</li>
          ) : (
            results?.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item)}
                  className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-3 py-2 text-left hover:bg-cream"
                >
                  <ProductThumb product={item} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-stone-900">{item.name}</span>
                    <span className="block text-sm text-stone-500">
                      {item.barcode || 'Sin código'} · {item.stock} en stock
                    </span>
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
      <Scanner
        open={scanning}
        onClose={() => setScanning(false)}
        onDetect={handleDetect}
        title="Escanear producto"
        validateManual={validateBarcode}
      />
    </div>
  )
}
