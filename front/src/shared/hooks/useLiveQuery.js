import { liveQuery } from 'dexie'
import { useEffect, useState } from 'react'

/**
 * Suscribe un componente a una consulta de Dexie: se vuelve a ejecutar cuando cambian
 * las tablas que lee. `deps` funciona como en useEffect. Devuelve `fallback` mientras
 * llega el primer resultado.
 */
export function useLiveQuery(querier, deps, fallback) {
  const [state, setState] = useState({ value: fallback, key: null })
  const key = JSON.stringify(deps)

  useEffect(() => {
    const subscription = liveQuery(querier).subscribe({
      next: (value) => setState({ value, key }),
      error: (error) => {
        console.error('Error en consulta local', error)
        setState({ value: fallback, key })
      },
    })
    return () => subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  // Conserva el último resultado mientras llega el nuevo para no parpadear al filtrar.
  return state.value
}
