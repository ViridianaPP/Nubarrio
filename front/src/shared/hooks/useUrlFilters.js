import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useDebounce } from './useDebounce'

/**
 * Filtros de un listado guardados en la URL (se conservan al recargar y con "atrás").
 * - `pagina` (1..n en la URL) se expone como `page` base 0.
 * - `q` es la búsqueda: `searchInput` se escribe al momento y se lleva a la URL con debounce.
 * - Cualquier otro filtro se lee con `params.get(...)` y se cambia con `updateParams`.
 */
export function useUrlFilters({ debounceMs = 400 } = {}) {
  const [params, setParams] = useSearchParams()
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const search = params.get('q') ?? ''
  const [searchInput, setSearchInput] = useState(search)
  const debouncedSearch = useDebounce(searchInput, debounceMs)

  const updateParams = useCallback(
    (changes) =>
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
          return next
        },
        { replace: true },
      ),
    [setParams],
  )

  useEffect(() => {
    setParams(
      (current) => {
        if ((current.get('q') ?? '') === debouncedSearch) return current
        const next = new URLSearchParams(current)
        if (debouncedSearch) next.set('q', debouncedSearch)
        else next.delete('q')
        next.delete('pagina')
        return next
      },
      { replace: true },
    )
  }, [debouncedSearch, setParams])

  /** Cambia un filtro y regresa a la primera página. */
  const setFilter = useCallback((key, value) => updateParams({ [key]: value, pagina: null }), [updateParams])

  const setPage = useCallback((next) => updateParams({ pagina: next > 0 ? String(next + 1) : null }), [updateParams])

  const clearFilters = useCallback(() => {
    setSearchInput('')
    setParams({}, { replace: true })
  }, [setParams])

  return { params, page, search, searchInput, setSearchInput, updateParams, setFilter, setPage, clearFilters }
}
