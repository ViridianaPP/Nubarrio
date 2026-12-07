import { useCallback, useState } from 'react'
import { notifyError } from '../utils/notify'
import { validate } from '../utils/validators'

/**
 * Manejo mínimo de formularios controlados con validación por esquema
 * y soporte para errores por campo que regresa el back.
 */
export function useForm(initialValues, schema) {
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const setField = useCallback((name, value) => {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => {
      if (!current[name]) return current
      const next = { ...current }
      delete next[name]
      return next
    })
  }, [])

  const handleChange = useCallback((event) => setField(event.target.name, event.target.value), [setField])

  const reset = useCallback((nextValues = initialValues) => {
    setValues(nextValues)
    setErrors({})
  }, [initialValues])

  /**
   * Devuelve un manejador de submit: valida, llama a `onValid(values)` y, si la API
   * regresa errores por campo, los coloca en el formulario. Los errores se notifican
   * con `onError` (por defecto, un toast).
   */
  const handleSubmit = (onValid, onError = notifyError) => async (event) => {
    event?.preventDefault()
    const found = validate(values, schema)
    setErrors(found)
    if (Object.keys(found).length > 0) {
      focusFirstError(found)
      return
    }
    setSubmitting(true)
    try {
      await onValid(values)
    } catch (error) {
      if (error?.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setErrors(error.fieldErrors)
        focusFirstError(error.fieldErrors)
      }
      onError(error)
    } finally {
      setSubmitting(false)
    }
  }

  return { values, errors, submitting, setField, setErrors, handleChange, handleSubmit, reset }
}

function focusFirstError(errors) {
  const [first] = Object.keys(errors)
  if (!first) return
  requestAnimationFrame(() => document.querySelector(`[name="${first}"]`)?.focus())
}
