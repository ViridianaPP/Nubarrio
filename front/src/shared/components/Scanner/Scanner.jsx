import { CameraOff, Flashlight, FlashlightOff, Keyboard, RotateCcw, ScanLine } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../utils/cn'
import { Alert } from '../Alert'
import { Button } from '../Button'
import { Input } from '../Input'
import { Modal } from '../Modal'
import { Select } from '../Select'
import { Spinner } from '../Spinner'
import { BARCODE_FORMATS, QR_FORMATS, useCameraScanner } from './useCameraScanner'

const FORMATS_BY_MODE = {
  barcode: BARCODE_FORMATS,
  qr: QR_FORMATS,
  all: [...BARCODE_FORMATS, ...QR_FORMATS],
}

/**
 * Modal para leer códigos con la cámara, con entrada manual como alternativa.
 * La cámara solo está encendida mientras el modal está abierto.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {() => void} props.onClose
 * @param {(code: string, format?: string) => void} props.onDetect Se llama con el código leído o escrito.
 *   El padre decide si cierra el modal; si no lo cierra, se puede escanear otro.
 * @param {'barcode'|'qr'|'all'} [props.mode] Formatos: barras (EAN-13/8, UPC-A/E, Code 128), QR o ambos.
 * @param {string} [props.title]
 * @param {string} [props.description]
 * @param {string} [props.manualLabel] Etiqueta del campo para escribir el código.
 * @param {string} [props.manualPlaceholder]
 * @param {(code: string) => string|null} [props.validateManual] Devuelve un mensaje si el código escrito no es válido.
 */
export function Scanner({
  open,
  onClose,
  onDetect,
  mode = 'barcode',
  title = 'Escanear código',
  description = 'Apunta la cámara al código de barras del producto.',
  manualLabel = 'Escribe el código',
  manualPlaceholder = 'Ej. 7501055300075',
  validateManual,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} description={description}>
      {open && (
        <ScannerBody
          mode={mode}
          onDetect={onDetect}
          manualLabel={manualLabel}
          manualPlaceholder={manualPlaceholder}
          validateManual={validateManual}
        />
      )}
    </Modal>
  )
}

function ScannerBody({ mode, onDetect, manualLabel, manualPlaceholder, validateManual }) {
  const [lastCode, setLastCode] = useState(null)
  const scanner = useCameraScanner({
    active: true,
    formats: FORMATS_BY_MODE[mode] ?? FORMATS_BY_MODE.barcode,
    onDetected: (code, format) => {
      setLastCode(code)
      onDetect(code, format)
    },
  })
  const { videoRef, status, error, devices, deviceId, setDeviceId, torch, toggleTorch, restart } = scanner
  const failed = status === 'error'

  return (
    <div className="space-y-4">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-stone-900">
        <video
          ref={videoRef}
          className={cn('size-full object-cover', failed && 'hidden')}
          muted
          playsInline
          autoPlay
          aria-label="Vista de la cámara"
        />
        {!failed && status !== 'detected' && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div
              className={cn(
                'relative rounded-2xl border-[3px] border-white/90 shadow-[0_0_0_9999px_rgb(0_0_0/0.35)]',
                mode === 'qr' ? 'size-48' : 'h-28 w-4/5',
              )}
            >
              {status === 'scanning' && (
                <span className="absolute inset-x-3 top-1/2 h-0.5 animate-pulse rounded-full bg-accent-400" />
              )}
            </div>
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
        {status === 'detected' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-stone-900/70 p-6 text-center text-white">
            <ScanLine className="size-9 text-accent-300" aria-hidden="true" />
            <p className="font-bold">Código leído</p>
            <p className="font-mono text-lg break-all">{lastCode}</p>
            <Button variant="secondary" icon={RotateCcw} onClick={restart}>
              Escanear otro
            </Button>
          </div>
        )}
        {torch.supported && status === 'scanning' && (
          <button
            type="button"
            onClick={toggleTorch}
            aria-pressed={torch.on}
            aria-label={torch.on ? 'Apagar linterna' : 'Encender linterna'}
            className="absolute right-3 bottom-3 flex size-12 cursor-pointer items-center justify-center rounded-full bg-white/90 text-stone-900 shadow-pop"
          >
            {torch.on ? <FlashlightOff className="size-5" aria-hidden="true" /> : <Flashlight className="size-5" aria-hidden="true" />}
          </button>
        )}
      </div>

      <p className="sr-only" role="status" aria-live="polite">
        {status === 'scanning' && 'Cámara lista, buscando un código'}
        {status === 'detected' && `Código leído: ${lastCode}`}
      </p>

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

      {devices.length > 1 && !failed && (
        <Select
          label="Cámara"
          options={devices.map((device, index) => ({
            value: device.deviceId,
            label: device.label || `Cámara ${index + 1}`,
          }))}
          value={deviceId ?? ''}
          placeholder="Cámara trasera (automática)"
          onChange={(event) => setDeviceId(event.target.value || null)}
        />
      )}

      <ManualEntry
        label={manualLabel}
        placeholder={manualPlaceholder}
        validate={validateManual}
        autoFocus={failed}
        onSubmit={onDetect}
      />
    </div>
  )
}

function ManualEntry({ label, placeholder, validate, autoFocus, onSubmit }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState(null)

  const handleSubmit = (event) => {
    event.preventDefault()
    const value = code.trim()
    const message = !value ? 'Escribe el código' : validate?.(value)
    if (message) {
      setError(message)
      return
    }
    setError(null)
    onSubmit(value, 'manual')
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="rounded-2xl bg-cream p-4 ring-1 ring-stone-900/5">
      <p className="mb-3 flex items-center gap-2 text-sm font-bold text-stone-700">
        <Keyboard className="size-4.5 text-stone-500" aria-hidden="true" />
        ¿No se puede escanear?
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <Input
          label={label}
          name="manualCode"
          className="flex-1"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          placeholder={placeholder}
          value={code}
          onChange={(event) => {
            setCode(event.target.value)
            if (error) setError(null)
          }}
          error={error}
          autoFocus={autoFocus}
          maxLength={128}
        />
        <Button type="submit" className="sm:mt-7">
          Usar código
        </Button>
      </div>
    </form>
  )
}
