import { Select } from '../../../shared/components'
import { ORDER_STATUS_OPTIONS } from '../../../shared/utils/orders'

/** Filtros por tienda y estado. `stores`: [{ id, name }] (null mientras cargan). */
export function OrderFilters({ stores, storeId, status, onStoreChange, onStatusChange }) {
  const storeOptions = (stores ?? []).map((store) => ({ value: String(store.id), label: store.name }))
  // Si la tienda de la URL no está en la lista (aún cargando o fuera de la primera página), se conserva.
  if (storeId && !storeOptions.some((option) => option.value === storeId)) {
    storeOptions.unshift({ value: storeId, label: stores ? `Tienda #${storeId}` : 'Cargando tiendas…' })
  }

  return (
    <div role="search" className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,16rem)]">
      <Select
        aria-label="Filtrar por tienda"
        placeholder="Tienda: todas"
        options={storeOptions}
        value={storeId}
        onChange={(event) => onStoreChange(event.target.value)}
      />
      <Select
        aria-label="Filtrar por estado"
        placeholder="Estado: todos"
        options={ORDER_STATUS_OPTIONS}
        value={status}
        onChange={(event) => onStatusChange(event.target.value)}
      />
    </div>
  )
}
