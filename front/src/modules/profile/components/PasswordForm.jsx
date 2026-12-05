import { KeyRound, Lock } from 'lucide-react'
import { Button, Card, Input } from '../../../shared/components'
import { useForm } from '../../../shared/hooks/useForm'
import { notifyError, notifySuccess } from '../../../shared/utils/notify'
import { newPasswordRules, rules } from '../../../shared/utils/validators'
import { changePassword } from '../services/profileService'
import { SectionHeader } from './SectionHeader'

const INITIAL_VALUES = { currentPassword: '', newPassword: '', confirmPassword: '' }
const SCHEMA = {
  currentPassword: [rules.required('La contraseña actual es obligatoria')],
  newPassword: [rules.required('La nueva contraseña es obligatoria'), ...newPasswordRules.slice(1)],
  confirmPassword: [
    rules.required('Confirma la nueva contraseña'),
    rules.matches('newPassword', 'Las contraseñas no coinciden'),
  ],
}

export function PasswordForm() {
  const { values, errors, submitting, setErrors, handleChange, handleSubmit, reset } = useForm(INITIAL_VALUES, SCHEMA)

  const onSubmit = handleSubmit(
    async ({ currentPassword, newPassword }) => {
      const { message } = await changePassword({ currentPassword, newPassword })
      notifySuccess(message)
      reset(INITIAL_VALUES)
    },
    (error) => {
      // El back responde 400 si la actual es incorrecta o si la nueva es igual a la actual.
      if (error.status === 400 && !error.hasFieldErrors) {
        const field = /actual es incorrecta/i.test(error.message) ? 'currentPassword' : 'newPassword'
        setErrors((current) => ({ ...current, [field]: error.message }))
        return
      }
      notifyError(error)
    },
  )

  return (
    <Card className="p-5 sm:p-6">
      <SectionHeader title="Cambiar contraseña" description="Usa una que no utilices en otros sitios." />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input
          label="Contraseña actual"
          name="currentPassword"
          type="password"
          icon={Lock}
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={handleChange}
          error={errors.currentPassword}
          required
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Nueva contraseña"
            name="newPassword"
            type="password"
            icon={KeyRound}
            autoComplete="new-password"
            hint="Mínimo 8 caracteres, con al menos una letra y un número."
            value={values.newPassword}
            onChange={handleChange}
            error={errors.newPassword}
            maxLength={64}
            required
          />
          <Input
            label="Confirmar contraseña"
            name="confirmPassword"
            type="password"
            icon={KeyRound}
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
            maxLength={64}
            required
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={submitting}>
            Actualizar contraseña
          </Button>
        </div>
      </form>
    </Card>
  )
}
