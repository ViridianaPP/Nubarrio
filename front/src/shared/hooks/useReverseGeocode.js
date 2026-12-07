import { useCallback, useEffect, useRef, useState } from 'react'
import { reverseGeocode } from '../utils/geocoding'

const DEBOUNCE_MS = 800

/**
 * Autocompleta un campo de dirección a partir de coordenadas.
 *
 * - `value`: texto actual del campo; `onChange(text)`: lo actualiza.
 * - `lookup({ lat, lng }, { immediate })`: busca la dirección. Espera ~800 ms a que las
 *   coordenadas dejen de cambiar (arrastre, teclado) salvo con `immediate` (GPS).
 *
 * Solo rellena el campo si está vacío o si su texto lo puso el autocompletado; si la
 * persona ya escribió algo, la dirección encontrada queda como `suggestion`.
 */
export function useReverseGeocode({ value, onChange }) {
  const [loading, setLoading] = useState(false)
  const [suggestion, setSuggestion] = useState(null)
  const [autoText, setAutoText] = useState(null)
  const valueRef = useRef(value)
  const autoTextRef = useRef(autoText)
  const onChangeRef = useRef(onChange)
  const timerRef = useRef(null)
  const controllerRef = useRef(null)

  useEffect(() => {
    valueRef.current = value
    autoTextRef.current = autoText
    onChangeRef.current = onChange
  })

  const cancel = useCallback(() => {
    clearTimeout(timerRef.current)
    controllerRef.current?.abort()
    controllerRef.current = null
  }, [])

  useEffect(() => cancel, [cancel])

  const fill = useCallback((text) => {
    onChangeRef.current(text)
    setAutoText(text)
    setSuggestion(null)
  }, [])

  const run = useCallback(
    async (point) => {
      const controller = new AbortController()
      controllerRef.current = controller
      setLoading(true)
      try {
        const text = await reverseGeocode(point.lat, point.lng, { signal: controller.signal })
        if (controller.signal.aborted || !text) return
        const current = valueRef.current ?? ''
        if (!current.trim() || current === autoTextRef.current) fill(text)
        else setSuggestion(text === current ? null : text)
      } catch {
        // Cancelada por una búsqueda más nueva: se ignora.
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null
          setLoading(false)
        }
      }
    },
    [fill],
  )

  const lookup = useCallback(
    (point, { immediate = false } = {}) => {
      cancel()
      setSuggestion(null)
      const lat = Number(point?.lat)
      const lng = Number(point?.lng)
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
        setLoading(false)
        return
      }
      if (immediate) {
        run({ lat, lng })
        return
      }
      setLoading(true)
      timerRef.current = setTimeout(() => run({ lat, lng }), DEBOUNCE_MS)
    },
    [cancel, run],
  )

  const applySuggestion = useCallback(() => {
    if (suggestion) fill(suggestion)
  }, [fill, suggestion])

  return {
    lookup,
    loading,
    suggestion: suggestion && suggestion !== value ? suggestion : null,
    applySuggestion,
    dismissSuggestion: () => setSuggestion(null),
    /** true mientras el campo conserve el texto que puso el autocompletado. */
    autofilled: Boolean(autoText) && value === autoText,
  }
}
