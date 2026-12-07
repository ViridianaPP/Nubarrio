import { Camera, ImagePlus, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Button, Spinner } from '../../../shared/components'
import { notifyError } from '../../../shared/utils/notify'
import { uploadReferencePhoto } from '../services/orderService'
import { ACCEPTED_IMAGE_TYPES, MAX_UPLOAD_BYTES, shrinkImage } from '../utils/images'

/**
 * Foto de referencia del domicilio (fachada, portón…). En el celular abre la cámara trasera.
 * Se sube al elegirla; `onChange(url | null)` y `onUploadingChange(bool)` informan al formulario.
 * Con `deferUpload` (sin conexión) no se sube: `onFileChange(file | null)` entrega la foto para
 * guardarla en el dispositivo y subirla después. `file` es la foto ya guardada (para la vista previa).
 */
export function ReferencePhotoInput({ value, file: savedFile, onChange, onFileChange, onUploadingChange, disabled, deferUpload }) {
  const id = useId()
  const inputRef = useRef(null)
  const [preview, setPreview] = useState(() => value || (savedFile ? URL.createObjectURL(savedFile) : null))
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => () => preview?.startsWith('blob:') && URL.revokeObjectURL(preview), [preview])

  const setBusy = (busy) => {
    setUploading(busy)
    onUploadingChange?.(busy)
  }

  const handleFile = async (event) => {
    const original = event.target.files?.[0]
    event.target.value = ''
    if (!original) return
    setError('')
    if (!ACCEPTED_IMAGE_TYPES.includes(original.type)) {
      setError('Usa una foto JPG, PNG o WebP.')
      return
    }
    const file = await shrinkImage(original)
    if (file.size > MAX_UPLOAD_BYTES) {
      setError('La foto pesa más de 5 MB. Intenta con otra.')
      return
    }
    setPreview(URL.createObjectURL(file))
    if (deferUpload) {
      onChange(null)
      onFileChange?.(file)
      return
    }
    onFileChange?.(null)
    setBusy(true)
    try {
      onChange(await uploadReferencePhoto(file))
    } catch (uploadError) {
      setPreview(null)
      onChange(null)
      setError(uploadError.offline ? 'Sin conexión: no se pudo subir la foto.' : uploadError.message)
      notifyError(uploadError)
    } finally {
      setBusy(false)
    }
  }

  const remove = () => {
    setPreview(null)
    setError('')
    onChange(null)
    onFileChange?.(null)
  }

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-stone-700" id={`${id}-label`}>
        Foto de referencia <span className="font-normal text-stone-500">(opcional)</span>
      </span>
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        capture="environment"
        className="sr-only"
        onChange={handleFile}
        disabled={disabled || uploading}
        aria-labelledby={`${id}-label`}
        aria-describedby={`${id}-hint`}
      />
      {preview ? (
        <div className="flex items-center gap-3 rounded-2xl bg-cream p-3 ring-1 ring-stone-900/5">
          <div className="relative size-24 shrink-0 overflow-hidden rounded-xl bg-stone-200">
            <img src={preview} alt="Vista previa de la foto de referencia" className="size-full object-cover" />
            {uploading && (
              <span className="absolute inset-0 flex items-center justify-center bg-white/70 text-brand-700">
                <Spinner label="Subiendo foto" />
              </span>
            )}
          </div>
          <div className="flex flex-1 flex-col gap-1">
            <p className="text-sm font-semibold text-stone-700">{uploading ? 'Subiendo foto…' : !value && savedFile ? 'Foto guardada en el dispositivo' : 'Foto lista'}</p>
            <div className="flex flex-wrap gap-1">
              <Button variant="ghost" icon={RefreshCw} onClick={() => inputRef.current?.click()} disabled={uploading || disabled}>
                Cambiar
              </Button>
              <Button variant="danger-ghost" icon={Trash2} onClick={remove} disabled={uploading || disabled}>
                Quitar
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          className="flex min-h-20 cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-stone-300 bg-white px-4 text-stone-700 transition-colors hover:border-brand-400 hover:bg-brand-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Camera className="size-6 text-brand-700" aria-hidden="true" />
          <span className="font-bold">Tomar o elegir foto</span>
          <ImagePlus className="size-5 text-stone-400" aria-hidden="true" />
        </button>
      )}
      {error ? (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      ) : (
        <p id={`${id}-hint`} className="text-sm text-stone-500">
          {deferUpload
            ? 'Sin conexión: la foto se guarda en este dispositivo y se sube al enviar el pedido. Máximo 5 MB.'
            : 'Una foto de tu fachada o portón ayuda a la tienda a encontrarte. Máximo 5 MB.'}
        </p>
      )}
    </div>
  )
}
