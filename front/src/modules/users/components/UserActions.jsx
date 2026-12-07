import { Ban, CircleCheck, Pencil, Trash2 } from 'lucide-react'
import { IconButton } from '../../../shared/components'
import { fullName } from '../../../shared/utils/format'

/** Acciones por usuario. La cuenta propia no se puede suspender ni eliminar (regla del back). */
export function UserActions({ user, isSelf, onEdit, onToggleStatus, onDelete }) {
  const name = fullName(user)
  return (
    <div className="flex items-center justify-end gap-1">
      <IconButton icon={Pencil} label={`Editar a ${name}`} onClick={() => onEdit(user)} />
      {!isSelf && (
        <>
          <IconButton
            icon={user.active ? Ban : CircleCheck}
            label={user.active ? `Suspender a ${name}` : `Activar a ${name}`}
            onClick={() => onToggleStatus(user)}
            className={user.active ? 'text-amber-700 hover:bg-amber-50' : 'text-emerald-700 hover:bg-emerald-50'}
          />
          <IconButton
            icon={Trash2}
            label={`Eliminar a ${name}`}
            variant="danger-ghost"
            onClick={() => onDelete(user)}
          />
        </>
      )}
    </div>
  )
}
