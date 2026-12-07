import { CameraOff, CircleCheck, CircleX, Keyboard } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Alert, Button, Input, Modal, Spinner } from '../../../../shared/components'
import { BARCODE_FORMATS, useCameraScanner } from '../../../../shared/components/Scanner'
import { cn } from '../../../../shared/utils/cn'
import { validateBarcode } from '../../services/productLookup'

/**
 * Escaneo continuo para el mostrador: cada código leído se agrega al carrito sin cerrar la
 * cámara. `onCode(code)` debe devolver `{ ok, label }` (o una promesa) para mostrar el resultado.
 */
export function ScanModal({ open, onClose, onCode }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Escanear productos"
      description="Pasa los productos uno tras otro frente a la cámara: se agregan solos a la venta."
      footer={
        <Button block onClick={onClose}>
          Listo
        </Button>
      }
    >
      {open && <ScanBody onCode={onCode} />}
    </Modal>
  )
}

function ScanBody({ onCode }) {
  const [log, setLog] = useState([])
  const [flash, setFlash] = useState(null)
  const flashTimer = useRef(null)
  useEffect(() => () => clearTimeout(flashTimer.current), [])
  const handle = async (code) => {
    const result = await onCode(code)
    setLog((current) => [{ key: `${Date.now()}-${code}`, code, ...result }, ...current].slice(0, 4))
    setFlash(result.ok ? 'ok' : 'error')
    clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setFlash(null), 900)
  }
  const { videoRef, status, error, restart } = useCameraScanner({
    active: true,
    formats: BARCODE_FORMATS,
    continuous: true,
    onDetected: handle,
  })
  const failed = status === 'error'

  return (
    <div className="space-y-4">
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-stone-900">
        <video ref={videoRef} className={cn('size-full object-cover', failed && 'hidden')} muted playsInline autoPlay aria-label="Vista de la cámara" />
        {!failed && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div
              className={cn(
                'h-24 w-4/5 rounded-2xl border-[3px] shadow-[0_0_0_9999px_rgb(0_0_0/0.35)] transition-colors',
                flash === 'ok' ? 'border-emerald-400' : flash === 'error' ? 'border-red-400' : 'border-white/90',
              )}
            />
          </div>
        )}
        {status === 'starting' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white">
            <Spinner label="Encendiendo la cámara" className="[&_svg]:size-7" />
            <p className="text-sm font-semibold">Encendiendo la cámara…</p>
          </div>
        )}
        {failed && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-stone-200">
            <CameraOff className="size-10" aria-hidden="true" />
            <p className="text-sm font-semibold">Cámara no disponible</p>
          </div>
        )}
      </div>

      {failed && (
        <Alert tone={error.kind === 'denied' ? 'warning' : 'error'} title="No pudimos usar la cámara">
          {error.message}{' '}
          {error.kind !== 'insecure' && error.kind !== 'unsupported' && (
            <button type="button" onClick={restart} className="cursor-pointer font-bold underline underline-offset-2">
              Reintentar
            </button>
          )}
        </Alert>
      )}

      <ul className="space-y-1.5" aria-live="polite" aria-label="Últimos códigos leídos">
        {log.map((item) => (
          <li
            key={item.key}
            className={cn(
              'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold',
              item.ok ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900',
            )}
          >
            {item.ok ? <CircleCheck className="size-4.5 shrink-0" aria-hidden="true" /> : <CircleX className="size-4.5 shrink-0" aria-hidden="true" />}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            <span className="font-mono text-xs opacity-70">{item.code}</span>
          </li>
        ))}
      </ul>

      <ManualCode onSubmit={handle} autoFocus={failed} />
    </div>
  )
}

function ManualCode({ onSubmit, autoFocus }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)
  const submit = (event) => {
    event.preventDefault()
    const value = code.trim()
    const message = value ? validateBarcode(value) : 'Escribe el código'
    if (message) {
      setError(message)
      return
    }
    setError(null)
    setCode('')
    onSubmit(value)
  }
  return (
    <form onSubmit={submit} noValidate className="rounded-2xl bg-cream p-4 ring-1 ring-stone-900/5">
      <p className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-700">
        <Keyboard className="size-4.5 text-stone-500" aria-hidden="true" />
        ¿No se puede escanear?
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <Input
          label="Escribe el código"
          name="manualCode"
          className="flex-1"
          autoComplete="off"
          spellCheck={false}
          placeholder="Ej. 7501055300075"
          value={code}
          onChange={(event) => {
            setCode(event.target.value)
            if (error) setError(null)
          }}
          error={error}
          autoFocus={autoFocus}
          maxLength={64}
        />
        <Button type="submit" className="sm:mt-7">
          Agregar
        </Button>
      </div>
    </form>
  )
}
