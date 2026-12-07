import { useId } from 'react'
import { Button, Input, Modal, Textarea } from '../../../shared/components'
import { useForm } from '../../../shared/hooks/useForm'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { rules } from '../../../shared/utils/validators'
import { createCategory, updateCategory } from '../services/categoryService'

const NAME_MAX = 80
const DESCRIPTION_MAX = 255

const SCHEMA = {
  name: [
    rules.required('El nombre de la categoría es obligatorio'),
    rules.maxLength(NAME_MAX, `El nombre de la categoría no debe exceder ${NAME_MAX} caracteres`),
  ],
  description: [rules.maxLength(DESCRIPTION_MAX, `La descripción no debe exceder ${DESCRIPTION_MAX} caracteres`)],
}

/** Alta y edición de categorías. Se monta de nuevo por cada categoría (usar `key`). */
export function CategoryFormModal({ category, onClose, onSaved }) {
  const isEdit = Boolean(category)
  const formId = useId()
  const { values, errors, submitting, setErrors, handleChange, handleSubmit } = useForm(
    { name: category?.name ?? '', description: category?.description ?? '' },
    SCHEMA,
  )

  const onSubmit = handleSubmit(
    async (formValues) => {
      const { message } = isEdit ? await updateCategory(category.id, formValues) : await createCategory(formValues)
      notifySuccess(message)
      onSaved()
    },
    (error) => {
      // 409: ya existe una categoría con ese nombre.
      if (error?.status === 409) {
        setErrors((current) => ({ ...current, name: error.message }))
        return
      }
      notifyError(error)
    },
  )

  return (
    <Modal
      open
      onClose={submitting ? undefined : onClose}
      dismissible={!submitting}
      title={isEdit ? 'Editar categoría' : 'Nueva categoría'}
      description={
        isEdit ? 'Los cambios se verán en todas las tiendas.' : 'Los vendedores podrán clasificar sus productos con ella.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={submitting}>
            {isEdit ? 'Guardar cambios' : 'Crear categoría'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <Input
          label="Nombre"
          name="name"
          autoComplete="off"
          placeholder="Por ejemplo: Abarrotes"
          value={values.name}
          onChange={handleChange}
          error={errors.name}
          maxLength={NAME_MAX}
          required
        />
        <Textarea
          label="Descripción (opcional)"
          name="description"
          placeholder="¿Qué productos van en esta categoría?"
          value={values.description}
          onChange={handleChange}
          error={errors.description}
          hint={`${values.description.length}/${DESCRIPTION_MAX} caracteres`}
          maxLength={DESCRIPTION_MAX}
        />
      </form>
    </Modal>
  )
}
