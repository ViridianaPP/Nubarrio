import { ImageOff, ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { IMAGE_TYPES, fileUrl, uploadImage, validateImageFile } from '../api/files'
import { useOnlineStatus } from '../hooks/useOnlineStatus'
import { cn } from '../utils/cn'
import { Button } from './Button'
import { Field } from './Field'
import { Spinner } from './Spinner'

/**
 * Selector de imagen con vista previa. Valida tipo (JPG, PNG, WebP) y tamaño (5 MB),
 * la sube a POST /api/files y entrega la url con `onChange(url)`; `onChange(null)` al quitarla.
 * Mientras sube, `onUploadingChange(true)` permite deshabilitar el guardado del formulario.
 *
 * @param {object} props
 * @param {string} props.label Etiqueta visible.
 * @param {string|null} props.value Url actual (la que regresó el back).
 * @param {(url: string|null) => void} props.onChange
 * @param {'square'|'circle'} [props.shape] Forma de la vista previa.
 */
export function ImageUpload({
  label,
  value,
  onChange,
  onUploadingChange,
  hint = 'JPG, PNG o WebP de hasta 5 MB.',
  error,
  disabled = false,
  shape = 'square',
  className,
  id: idProp,
}) {
  const generatedId = useId()
  const id = idProp ?? generatedId
  const inputRef = useRef(null)
  const online = useOnlineStatus()
  const [preview, setPreview] = useState(null) // url local mientras sube
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [localError, setLocalError] = useState(null)
  const [broken, setBroken] = useState(false)

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const setBusy = (busy) => {
    setUploading(busy)
    onUploadingChange?.(busy)
  }

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const invalid = validateImageFile(file)
    if (invalid) {
      setLocalError(invalid)
      return
    }
    setLocalError(null)
    setPreview(URL.createObjectURL(file))
    setProgress(0)
    setBusy(true)
    try {
      const { url } = await uploadImage(file, { onProgress: setProgress })
      setBroken(false)
      onChange(url)
    } catch (uploadError) {
      setLocalError(uploadError.message)
    } finally {
      setPreview(null)
      setBusy(false)
    }
  }

  const shown = preview ?? fileUrl(value)
  const blocked = disabled || uploading || !online
  const message = error ?? localError
  const fieldHint = !online ? 'Necesitas internet para subir una imagen.' : hint

  return (
    <Field id={id} label={label} hint={fieldHint} error={message} className={className}>
      <div className="flex items-center gap-4">
        <div
          className={cn(
            'relative flex size-24 shrink-0 items-center justify-center overflow-hidden bg-cream-dark ring-1 ring-stone-900/10',
            shape === 'circle' ? 'rounded-full' : 'rounded-2xl',
          )}
        >
          {shown && !broken ? (
            <img
              src={shown}
              alt={label ? `Vista previa: ${label}` : 'Vista previa'}
              className="size-full object-cover"
              onError={() => !preview && setBroken(true)}
            />
          ) : shown && broken ? (
            <ImageOff className="size-8 text-stone-400" aria-label="No se pudo mostrar la imagen" />
          ) : (
            <ImagePlus className="size-8 text-stone-400" aria-hidden="true" />
          )}
          {uploading && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-white/75 text-brand-800">
              <Spinner label="Subiendo imagen" />
              <span className="text-xs font-bold">{progress}%</span>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <input
            ref={inputRef}
            id={id}
            type="file"
            accept={IMAGE_TYPES.join(',')}
            className="sr-only"
            onChange={handleFile}
            disabled={blocked}
            aria-invalid={message ? true : undefined}
            aria-describedby={message ? `${id}-error` : `${id}-hint`}
            tabIndex={-1}
          />
          <Button
            variant="secondary"
            icon={value ? RefreshCw : ImagePlus}
            onClick={() => inputRef.current?.click()}
            disabled={blocked}
            aria-controls={id}
          >
            {value ? 'Cambiar imagen' : 'Subir imagen'}
          </Button>
          {value && (
            <Button
              variant="danger-ghost"
              icon={Trash2}
              onClick={() => {
                setLocalError(null)
                onChange(null)
              }}
              disabled={disabled || uploading}
            >
              Quitar
            </Button>
          )}
        </div>
      </div>
    </Field>
  )
}
