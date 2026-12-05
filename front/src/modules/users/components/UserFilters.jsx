import { Search } from 'lucide-react'
import { Input, Select } from '../../../shared/components'
import { ROLE_OPTIONS } from '../../../shared/utils/roles'

const STATUS_OPTIONS = [
  { value: 'true', label: 'Activos' },
  { value: 'false', label: 'Suspendidos' },
]

export function UserFilters({ search, role, active, onSearchChange, onRoleChange, onActiveChange }) {
  return (
    <div role="search" className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_12rem_12rem] sm:p-6">
      <Input
        type="search"
        aria-label="Buscar usuarios"
        placeholder="Buscar por nombre o correo"
        icon={Search}
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <div className="grid grid-cols-2 gap-3 sm:contents">
        <Select
          aria-label="Filtrar por rol"
          placeholder="Todos los roles"
          options={ROLE_OPTIONS}
          value={role}
          onChange={(event) => onRoleChange(event.target.value)}
        />
        <Select
          aria-label="Filtrar por estado"
          placeholder="Todos los estados"
          options={STATUS_OPTIONS}
          value={active}
          onChange={(event) => onActiveChange(event.target.value)}
        />
      </div>
    </div>
  )
}
