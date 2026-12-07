import { Mail, Phone } from 'lucide-react'
import { Button, Card, Input } from '../../../shared/components'
import { useForm } from '../../../shared/hooks/useForm'
import { notifySuccess } from '../../../shared/utils/notify'
import { personSchema } from '../../../shared/utils/validators'
import { useSessionStore } from '../../auth'
import { updateProfile } from '../services/profileService'
import { SectionHeader } from './SectionHeader'

/** Datos personales. Se monta de nuevo cuando cambia el usuario (usar `key`). */
export function ProfileForm({ user }) {
  const setUser = useSessionStore((state) => state.setUser)
  const { values, errors, submitting, setField, handleChange, handleSubmit } = useForm(
    { name: user.name ?? '', lastName: user.lastName ?? '', phone: user.phone ?? '' },
    personSchema,
  )

  const dirty =
    values.name.trim() !== (user.name ?? '') ||
    values.lastName.trim() !== (user.lastName ?? '') ||
    values.phone.trim() !== (user.phone ?? '')

  const onSubmit = handleSubmit(async (formValues) => {
    const { data, message } = await updateProfile(formValues)
    setUser(data)
    notifySuccess(message)
  })

  return (
    <Card className="p-5 sm:p-6">
      <SectionHeader title="Datos personales" description="Así te verán las tiendas y el equipo de Nubarrio." />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Nombre"
            name="name"
            autoComplete="given-name"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
            maxLength={80}
            required
          />
          <Input
            label="Apellidos"
            name="lastName"
            autoComplete="family-name"
            value={values.lastName}
            onChange={handleChange}
            error={errors.lastName}
            maxLength={80}
            required
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Correo electrónico"
            name="email"
            icon={Mail}
            value={user.email}
            readOnly
            disabled
            hint="El correo no se puede cambiar."
          />
          <Input
            label="Teléfono (opcional)"
            name="phone"
            type="tel"
            icon={Phone}
            autoComplete="tel-national"
            inputMode="numeric"
            placeholder="10 dígitos"
            value={values.phone}
            onChange={(event) => setField('phone', event.target.value.replace(/\D/g, '').slice(0, 10))}
            error={errors.phone}
          />
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={submitting} disabled={!dirty}>
            Guardar cambios
          </Button>
        </div>
      </form>
    </Card>
  )
}
