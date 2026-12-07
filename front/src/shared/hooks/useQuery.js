import { useCallback, useEffect, useState } from 'react'

/**
 * Lectura de datos con cancelación: vuelve a pedir cuando cambian los parámetros
 * y descarta respuestas viejas. `queryFn(params, { signal })` debe ser estable
 * (por ejemplo, una función de un servicio).
 *
 * Devuelve { data, error, loading, reload }. `data` conserva el último resultado
 * mientras llega el siguiente, para no parpadear al paginar o filtrar.
 */
export function useQuery(queryFn, params) {
  const [version, setVersion] = useState(0)
  const key = JSON.stringify([params, version])
  const [result, setResult] = useState({ key: null, data: null, error: null })

  useEffect(() => {
    const controller = new AbortController()
    const [currentParams] = JSON.parse(key)
    queryFn(currentParams, { signal: controller.signal })
      .then((data) => setResult({ key, data, error: null }))
      .catch((error) => {
        if (!controller.signal.aborted) setResult((current) => ({ key, data: current.data, error }))
      })
    return () => controller.abort()
  }, [queryFn, key])

  const reload = useCallback(() => setVersion((value) => value + 1), [])

  return { data: result.data, error: result.error, loading: result.key !== key, reload }
}
