import { toast } from 'sonner'

/** Muestra un error de API como toast. Si trae errores por campo, el detalle va en el formulario. */
export function notifyError(error, fallback = 'No fue posible completar la acción') {
  if (error?.offline) {
    toast.error('Sin conexión', { id: 'offline-action', description: error.message })
    return
  }
  if (error?.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
    toast.error('Revisa los campos marcados', { description: error.message })
    return
  }
  toast.error(error?.message || fallback)
}

export function notifySuccess(message) {
  toast.success(message)
}

/**
 * Manejador de errores para formularios con correo: un 409 (correo ya registrado)
 * se muestra en el campo `email`; lo demás, como toast.
 */
export const emailConflictHandler = (setErrors) => (error) => {
  if (error?.status === 409) {
    setErrors((current) => ({ ...current, email: error.message }))
    return
  }
  notifyError(error)
}
