import { Lock, Mail, Phone } from 'lucide-react'
import { useId } from 'react'
import { Button, Input, Modal, Select } from '../../../shared/components'
import { useForm } from '../../../shared/hooks/useForm'
import { emailConflictHandler, notifySuccess } from '../../../shared/utils/notify'
import { ROLE_OPTIONS, ROLES } from '../../../shared/utils/roles'
import { emailRules, newPasswordRules, personSchema, rules } from '../../../shared/utils/validators'
import { createUser, updateUser } from '../services/userService'

const roleRules = [rules.oneOf(Object.values(ROLES), 'El rol es obligatorio')]
const CREATE_SCHEMA = { ...personSchema, email: emailRules, role: roleRules, password: newPasswordRules }
const EDIT_SCHEMA = { ...personSchema, email: emailRules, role: roleRules }

const toFormValues = (user) => ({
  name: user?.name ?? '',
  lastName: user?.lastName ?? '',
  email: user?.email ?? '',
  phone: user?.phone ?? '',
  role: user?.role ?? ROLES.CUSTOMER,
  password: '',
})

/** Alta y edición de usuarios. Se monta de nuevo por cada usuario (usar `key`). */
export function UserFormModal({ user, isSelf, onClose, onSaved }) {
  const isEdit = Boolean(user)
  const formId = useId()
  const { values, errors, submitting, setField, setErrors, handleChange, handleSubmit } = useForm(
    toFormValues(user),
    isEdit ? EDIT_SCHEMA : CREATE_SCHEMA,
  )

  const onSubmit = handleSubmit(async (formValues) => {
    const { message } = isEdit ? await updateUser(user.id, formValues) : await createUser(formValues)
    notifySuccess(message)
    onSaved()
  }, emailConflictHandler(setErrors))

  return (
    <Modal
      open
      onClose={submitting ? undefined : onClose}
      dismissible={!submitting}
      title={isEdit ? 'Editar usuario' : 'Nuevo usuario'}
      description={isEdit ? 'Actualiza los datos de la cuenta.' : 'La persona podrá entrar con este correo y contraseña.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={submitting}>
            {isEdit ? 'Guardar cambios' : 'Crear usuario'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Nombre"
            name="name"
            autoComplete="off"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
            maxLength={80}
            required
          />
          <Input
            label="Apellidos"
            name="lastName"
            autoComplete="off"
            value={values.lastName}
            onChange={handleChange}
            error={errors.lastName}
            maxLength={80}
            required
          />
        </div>
        <Input
          label="Correo electrónico"
          name="email"
          type="email"
          icon={Mail}
          autoComplete="off"
          inputMode="email"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
          maxLength={120}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Teléfono (opcional)"
            name="phone"
            type="tel"
            icon={Phone}
            inputMode="numeric"
            placeholder="10 dígitos"
            value={values.phone}
            onChange={(event) => setField('phone', event.target.value.replace(/\D/g, '').slice(0, 10))}
            error={errors.phone}
          />
          <Select
            label="Rol"
            name="role"
            options={ROLE_OPTIONS}
            value={values.role}
            onChange={handleChange}
            error={errors.role}
            disabled={isSelf}
            hint={isSelf ? 'No puedes cambiar tu propio rol.' : undefined}
            required
          />
        </div>
        {!isEdit && (
          <Input
            label="Contraseña inicial"
            name="password"
            type="password"
            icon={Lock}
            autoComplete="new-password"
            hint="Mínimo 8 caracteres, con al menos una letra y un número."
            value={values.password}
            onChange={handleChange}
            error={errors.password}
            maxLength={64}
            required
          />
        )}
      </form>
    </Modal>
  )
}
