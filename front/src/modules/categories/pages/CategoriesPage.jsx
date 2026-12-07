import { Ban, CircleCheck, Pencil, Plus, SearchX, Tags, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  IconButton,
  ListSkeleton,
  PageHeader,
  Pagination,
} from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useQuery } from '../../../shared/hooks/useQuery'
import { useUrlFilters } from '../../../shared/hooks/useUrlFilters'
import { formatDate } from '../../../shared/utils/format'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { CategoryFilters } from '../components/CategoryFilters'
import { CategoryFormModal } from '../components/CategoryFormModal'
import { deleteCategory, listCategories, updateCategoryStatus } from '../services/categoryService'

const PAGE_SIZE = 10

export default function CategoriesPage() {
  useDocumentTitle('Categorías')
  const { params, page, search, searchInput, setSearchInput, setFilter, setPage, clearFilters } = useUrlFilters()
  const active = params.get('estado') ?? ''

  const { data, error, loading, reload } = useQuery(listCategories, { page, size: PAGE_SIZE, search, active })

  const [editing, setEditing] = useState(null) // null | { category } (category null = nueva)
  const [pending, setPending] = useState(null) // null | { type: 'status' | 'delete', category, conflict? }
  const [confirming, setConfirming] = useState(false)

  const categories = data?.content ?? []
  const hasFilters = Boolean(search || active)

  const handleSaved = () => {
    setEditing(null)
    reload()
  }

  const runAction = async (type, category) => {
    setConfirming(true)
    try {
      const { message } =
        type === 'delete' ? await deleteCategory(category.id) : await updateCategoryStatus(category.id, !category.active)
      notifySuccess(message)
      setPending(null)
      // Si se borró la última de la página, regresa a la anterior.
      if (type === 'delete' && categories.length === 1 && page > 0) setPage(page - 1)
      else reload()
    } catch (actionError) {
      // 409: la categoría tiene productos; se explica en el mismo diálogo y se ofrece desactivarla.
      if (type === 'delete' && actionError.status === 409) {
        setPending({ type: 'delete', category, conflict: actionError.message })
      } else {
        notifyError(actionError)
      }
    } finally {
      setConfirming(false)
    }
  }

  const handleConfirm = () => {
    const { type, category, conflict } = pending
    // Tras un 409, el botón principal ofrece desactivar en lugar de eliminar.
    if (conflict) return runAction('status', category)
    return runAction(type, category)
  }

  const actions = (category) => (
    <CategoryActions
      category={category}
      onEdit={(target) => setEditing({ category: target })}
      onToggleStatus={(target) => setPending({ type: 'status', category: target })}
      onDelete={(target) => setPending({ type: 'delete', category: target })}
    />
  )

  const columns = [
    { key: 'name', header: 'Categoría', render: (category) => <CategoryInfo category={category} /> },
    { key: 'status', header: 'Estado', render: (category) => <CategoryStatusBadge active={category.active} /> },
    {
      key: 'updatedAt',
      header: 'Actualizada',
      render: (category) => formatDate(category.updatedAt ?? category.createdAt),
      className: 'whitespace-nowrap text-stone-600',
    },
    { key: 'actions', header: <span className="sr-only">Acciones</span>, className: 'w-0 text-right', render: actions },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Administración"
        title="Categorías"
        description={data ? countLabel(data.totalElements) : 'El catálogo general con el que se ordenan los productos.'}
        actions={
          <Button icon={Plus} onClick={() => setEditing({ category: null })}>
            Nueva categoría
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <CategoryFilters
          search={searchInput}
          active={active}
          onSearchChange={setSearchInput}
          onActiveChange={(value) => setFilter('estado', value)}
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
            <ListSkeleton label="Cargando categorías" rounded="rounded-xl" />
          ) : categories.length === 0 ? (
            hasFilters ? (
              <EmptyState
                icon={SearchX}
                title="Sin resultados"
                description="No encontramos categorías con esos filtros."
                action={
                  <Button variant="secondary" onClick={clearFilters}>
                    Limpiar filtros
                  </Button>
                }
              />
            ) : (
              <EmptyState
                icon={Tags}
                title="Aún no hay categorías"
                description="Crea la primera para que los vendedores ordenen sus productos."
                action={
                  <Button icon={Plus} onClick={() => setEditing({ category: null })}>
                    Nueva categoría
                  </Button>
                }
              />
            )
          ) : (
            <>
              <DataTable
                caption="Lista de categorías"
                columns={columns}
                rows={categories}
                busy={loading}
                renderCard={(category) => (
                  <div className="flex flex-col gap-2">
                    <CategoryInfo category={category} />
                    <div className="flex items-center justify-between gap-2 pl-14">
                      <CategoryStatusBadge active={category.active} />
                      {actions(category)}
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
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </Card>

      {editing && (
        <CategoryFormModal
          key={editing.category?.id ?? 'nueva'}
          category={editing.category}
          onClose={() => setEditing(null)}
          onSaved={handleSaved}
        />
      )}

      <ConfirmDialog
        open={Boolean(pending)}
        loading={confirming}
        tone={confirmTone(pending)}
        title={confirmTitle(pending)}
        description={confirmDescription(pending)}
        confirmLabel={confirmLabel(pending)}
        cancelLabel={pending?.conflict ? 'Cerrar' : 'Cancelar'}
        onConfirm={pending?.conflict && !pending.category.active ? () => setPending(null) : handleConfirm}
        onCancel={() => setPending(null)}
      >
        {pending?.conflict && (
          <Alert tone="warning" title={pending.conflict}>
            {pending.category.active
              ? 'Puedes desactivarla para que ya no se use en productos nuevos.'
              : 'Ya está desactivada, así que no se usará en productos nuevos.'}
          </Alert>
        )}
      </ConfirmDialog>
    </>
  )
}

function CategoryInfo({ category }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700">
        <Tags className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate font-bold text-stone-900">{category.name}</p>
        <p className="line-clamp-2 text-sm text-stone-600">{category.description || 'Sin descripción'}</p>
      </div>
    </div>
  )
}

function CategoryStatusBadge({ active }) {
  return (
    <Badge tone={active ? 'success' : 'neutral'} dot>
      {active ? 'Activa' : 'Inactiva'}
    </Badge>
  )
}

function CategoryActions({ category, onEdit, onToggleStatus, onDelete }) {
  const { name, active } = category
  return (
    <div className="flex items-center justify-end gap-1">
      <IconButton icon={Pencil} label={`Editar ${name}`} onClick={() => onEdit(category)} />
      <IconButton
        icon={active ? Ban : CircleCheck}
        label={active ? `Desactivar ${name}` : `Activar ${name}`}
        onClick={() => onToggleStatus(category)}
        className={active ? 'text-amber-700 hover:bg-amber-50' : 'text-emerald-700 hover:bg-emerald-50'}
      />
      <IconButton icon={Trash2} label={`Eliminar ${name}`} variant="danger-ghost" onClick={() => onDelete(category)} />
    </div>
  )
}

function countLabel(total) {
  return `${total} ${total === 1 ? 'categoría' : 'categorías'} en el catálogo`
}

function confirmTone(pending) {
  if (!pending) return 'primary'
  if (pending.conflict) return pending.category.active ? 'danger' : 'primary'
  return pending.type === 'delete' || pending.category.active ? 'danger' : 'primary'
}

function confirmTitle(pending) {
  if (!pending) return ''
  const { name, active } = pending.category
  if (pending.type === 'delete') return `¿Eliminar ${name}?`
  return active ? `¿Desactivar ${name}?` : `¿Activar ${name}?`
}

function confirmDescription(pending) {
  if (!pending || pending.conflict) return undefined
  if (pending.type === 'delete') return 'Se borrará del catálogo de forma permanente. Esta acción no se puede deshacer.'
  return pending.category.active
    ? 'Los vendedores ya no podrán asignarla a productos nuevos. Los productos que ya la usan no cambian.'
    : 'Los vendedores podrán volver a asignarla a sus productos.'
}

function confirmLabel(pending) {
  if (!pending) return 'Confirmar'
  if (pending.conflict) return pending.category.active ? 'Desactivar' : 'Entendido'
  if (pending.type === 'delete') return 'Eliminar'
  return pending.category.active ? 'Desactivar' : 'Activar'
}
