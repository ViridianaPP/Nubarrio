import { Search } from 'lucide-react'
import { Input, Select } from '../../../shared/components'

const STATUS_OPTIONS = [
  { value: 'true', label: 'Activas' },
  { value: 'false', label: 'Inactivas' },
]

export function CategoryFilters({ search, active, onSearchChange, onActiveChange }) {
  return (
    <div role="search" className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_12rem] sm:p-6">
      <Input
        type="search"
        aria-label="Buscar categorías"
        placeholder="Buscar por nombre"
        icon={Search}
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <Select
        aria-label="Filtrar por estado"
        placeholder="Estado: todas"
        options={STATUS_OPTIONS}
        value={active}
        onChange={(event) => onActiveChange(event.target.value)}
      />
    </div>
  )
}
