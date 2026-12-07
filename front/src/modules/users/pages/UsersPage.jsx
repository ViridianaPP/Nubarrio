import { SearchX, UserPlus, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { selectUser, useSessionStore } from '../../auth'
import {
  Alert,
  Avatar,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  Skeleton,
} from '../../../shared/components'
import { useDebounce } from '../../../shared/hooks/useDebounce'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useQuery } from '../../../shared/hooks/useQuery'
import { formatDate, formatPhone, fullName } from '../../../shared/utils/format'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { UserActions } from '../components/UserActions'
import { RoleBadge, StatusBadge } from '../components/UserBadges'
import { UserFilters } from '../components/UserFilters'
import { UserFormModal } from '../components/UserFormModal'
import { deleteUser, listUsers, updateUserStatus } from '../services/userService'

const PAGE_SIZE = 10

export default function UsersPage() {
  useDocumentTitle('Usuarios')
  const currentUser = useSessionStore(selectUser)

  // Los filtros viven en la URL: se conservan al recargar y con el botón "atrás".
  const [params, setParams] = useSearchParams()
  const page = Math.max(Number(params.get('pagina') ?? 1) - 1, 0)
  const role = params.get('rol') ?? ''
  const active = params.get('estado') ?? ''
  const [searchInput, setSearchInput] = useState(params.get('q') ?? '')
  const search = useDebounce(searchInput, 400)

  const updateParams = (changes) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        Object.entries(changes).forEach(([key, value]) => (value ? next.set(key, value) : next.delete(key)))
        return next
      },
      { replace: true },
    )

  useEffect(() => {
    setParams(
      (current) => {
        if ((current.get('q') ?? '') === search) return current
        const next = new URLSearchParams(current)
        if (search) next.set('q', search)
        else next.delete('q')
        next.delete('pagina')
        return next
      },
      { replace: true },
    )
  }, [search, setParams])

  const { data, error, loading, reload } = useQuery(listUsers, {
    page,
    size: PAGE_SIZE,
    search: params.get('q') ?? '',
    role,
    active,
  })

  const [editing, setEditing] = useState(null) // null | { user } (user null = nuevo)
  const [pending, setPending] = useState(null) // null | { type: 'status' | 'delete', user }
  const [confirming, setConfirming] = useState(false)

  const hasFilters = Boolean(params.get('q') || role || active)
  const users = data?.content ?? []
  const isSelf = (user) => user.id === currentUser?.id

  const clearFilters = () => {
    setSearchInput('')
    setParams({}, { replace: true })
  }

  const handleSaved = () => {
    setEditing(null)
    reload()
  }

  const handleConfirm = async () => {
    const { type, user } = pending
    setConfirming(true)
    try {
      const { message } = type === 'delete' ? await deleteUser(user.id) : await updateUserStatus(user.id, !user.active)
      notifySuccess(message)
      setPending(null)
      // Si se borró el último de la página, regresa a la anterior.
      if (type === 'delete' && users.length === 1 && page > 0) updateParams({ pagina: String(page) })
      else reload()
    } catch (actionError) {
      notifyError(actionError)
    } finally {
      setConfirming(false)
    }
  }

  const columns = [
    {
      key: 'user',
      header: 'Usuario',
      render: (user) => <UserIdentity user={user} isSelf={isSelf(user)} />,
    },
    { key: 'phone', header: 'Teléfono', render: (user) => formatPhone(user.phone), className: 'whitespace-nowrap' },
    { key: 'role', header: 'Rol', render: (user) => <RoleBadge role={user.role} /> },
    { key: 'status', header: 'Estado', render: (user) => <StatusBadge active={user.active} /> },
    {
      key: 'createdAt',
      header: 'Alta',
      render: (user) => formatDate(user.createdAt),
      className: 'whitespace-nowrap text-stone-600',
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      className: 'w-0 text-right',
      render: (user) => (
        <UserActions
          user={user}
          isSelf={isSelf(user)}
          onEdit={(target) => setEditing({ user: target })}
          onToggleStatus={(target) => setPending({ type: 'status', user: target })}
          onDelete={(target) => setPending({ type: 'delete', user: target })}
        />
      ),
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Usuarios"
        description={data ? countLabel(data.totalElements) : 'Cuentas de clientes, vendedores y administradores.'}
        actions={
          <Button icon={UserPlus} onClick={() => setEditing({ user: null })}>
            Nuevo usuario
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <UserFilters
          search={searchInput}
          role={role}
          active={active}
          onSearchChange={setSearchInput}
          onRoleChange={(value) => updateParams({ rol: value, pagina: null })}
          onActiveChange={(value) => updateParams({ estado: value, pagina: null })}
        />
        {error && data && (
          <div className="px-4 pb-4 sm:px-6">
            <Alert tone={error.offline ? 'warning' : 'error'} title="No pudimos actualizar la lista">
              {error.offline ? 'Estás viendo la última información cargada.' : error.message}{' '}
              <button type="button" onClick={reload} className="cursor-pointer font-bold underline underline-offset-2">
                Reintentar
              </button>
            </Alert>
          </div>
        )}
        <div className="border-t border-stone-100">
          {error && !data ? (
            <ErrorState error={error} onRetry={reload} />
          ) : !data ? (
            <ListSkeleton />
          ) : users.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="Sin resultados"
                description="No encontramos usuarios con esos filtros."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState icon={Users} title="Aún no hay usuarios" description="Crea la primera cuenta para empezar." />
            )
          ) : (
            <>
              <DataTable
                caption="Lista de usuarios"
                columns={columns}
                rows={users}
                busy={loading}
                renderCard={(user) => (
                  <div className="flex flex-col gap-3">
                    <UserIdentity user={user} isSelf={isSelf(user)} />
                    <div className="flex flex-wrap items-center gap-2 pl-14">
                      <RoleBadge role={user.role} />
                      <StatusBadge active={user.active} />
                    </div>
                    <div className="flex items-center justify-between gap-2 pl-14">
                      <span className="text-sm text-stone-500">Alta: {formatDate(user.createdAt)}</span>
                      <UserActions
                        user={user}
                        isSelf={isSelf(user)}
                        onEdit={(target) => setEditing({ user: target })}
                        onToggleStatus={(target) => setPending({ type: 'status', user: target })}
                        onDelete={(target) => setPending({ type: 'delete', user: target })}
                      />
                    </div>
                  </div>
                )}
              />
              <Pagination
                page={data.page}
                size={data.size}
                totalPages={data.totalPages}
                totalElements={data.totalElements}
                disabled={loading}
                onPageChange={(next) => updateParams({ pagina: next > 0 ? String(next + 1) : null })}
              />
            </>
          )}
        </div>
      </Card>

      {editing && (
        <UserFormModal
          key={editing.user?.id ?? 'nuevo'}
          user={editing.user}
          isSelf={editing.user ? isSelf(editing.user) : false}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        loading={confirming}
        tone={pending?.type === 'delete' || pending?.user.active ? 'danger' : 'primary'}
        title={confirmTitle(pending)}
        description={confirmDescription(pending)}
        confirmLabel={confirmLabel(pending)}
        onConfirm={handleConfirm}
        onCancel={() => setPending(null)}
      />
    </>
  )
}

function UserIdentity({ user, isSelf }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar name={user.name} lastName={user.lastName} />
      <div className="min-w-0">
        <p className="truncate font-bold text-stone-900">
          {fullName(user)}
          {isSelf && <span className="ml-2 text-xs font-bold text-accent-700">(tú)</span>}
        </p>
        <p className="truncate text-sm text-stone-600">{user.email}</p>
      </div>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="space-y-4 p-4 sm:p-6" aria-label="Cargando usuarios">
      {Array.from({ length: 5 }, (_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-11 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  )
}

function countLabel(total) {
  return `${total} ${total === 1 ? 'cuenta registrada' : 'cuentas registradas'}`
}

function confirmTitle(pending) {
  if (!pending) return ''
  const name = fullName(pending.user)
  if (pending.type === 'delete') return `¿Eliminar a ${name}?`
  return pending.user.active ? `¿Suspender a ${name}?` : `¿Activar a ${name}?`
}

function confirmDescription(pending) {
  if (!pending) return ''
  if (pending.type === 'delete') return 'Se borrará la cuenta de forma permanente. Esta acción no se puede deshacer.'
  return pending.user.active
    ? 'No podrá iniciar sesión hasta que vuelvas a activar su cuenta.'
    : 'Podrá volver a iniciar sesión con su correo y contraseña.'
}

function confirmLabel(pending) {
  if (!pending) return 'Confirmar'
  if (pending.type === 'delete') return 'Eliminar'
  return pending.user.active ? 'Suspender' : 'Activar'
}
