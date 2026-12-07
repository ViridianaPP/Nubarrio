import { Search } from 'lucide-react'
import { Input, Select } from '../../../shared/components'
import { STORE_STATUS } from '../services/storeService'

const STATUS_OPTIONS = [
  { value: STORE_STATUS.ACTIVE, label: 'Activas' },
  { value: STORE_STATUS.SUSPENDED, label: 'Suspendidas' },
]

export function StoreFilters({ search, status, onSearchChange, onStatusChange }) {
  return (
    <div role="search" className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:p-6">
      <Input
        type="search"
        aria-label="Buscar tiendas"
        placeholder="Buscar tienda, dirección o dueño"
        icon={Search}
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <Select
        aria-label="Filtrar por estado"
        placeholder="Estado: todas"
        options={STATUS_OPTIONS}
        value={status}
        onChange={(event) => onStatusChange(event.target.value)}
      />
    </div>
  )
}
