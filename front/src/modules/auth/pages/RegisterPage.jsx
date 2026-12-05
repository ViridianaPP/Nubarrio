import { Lock, Mail, Phone } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button, Input } from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useForm } from '../../../shared/hooks/useForm'
import { emailConflictHandler } from '../../../shared/utils/notify'
import { ROLES } from '../../../shared/utils/roles'
import { emailRules, newPasswordRules, personSchema, rules } from '../../../shared/utils/validators'
import { AuthCard } from '../components/AuthCard'
import { RoleChoice } from '../components/RoleChoice'
import { useAuthRedirect } from '../hooks/useAuthRedirect'
import { register } from '../services/authService'
import { useSessionStore } from '../store/sessionStore'

const INITIAL_VALUES = { role: ROLES.CUSTOMER, name: '', lastName: '', email: '', phone: '', password: '' }
const SCHEMA = {
  role: [rules.oneOf([ROLES.CUSTOMER, ROLES.SELLER], 'Elige cómo usarás Nubarrio')],
  ...personSchema,
  email: emailRules,
  password: newPasswordRules,
}

export default function RegisterPage() {
  useDocumentTitle('Crear cuenta')
  const startSession = useSessionStore((state) => state.startSession)
  const redirect = useAuthRedirect()
  const { values, errors, submitting, setField, setErrors, handleChange, handleSubmit } = useForm(INITIAL_VALUES, SCHEMA)

  const onSubmit = handleSubmit(async (formValues) => {
    const session = await register(formValues)
    startSession(session)
    toast.success('¡Bienvenido a Nubarrio!', {
      description: formValues.role === ROLES.SELLER ? 'Ya puedes preparar tu tienda.' : 'Ya puedes empezar a pedir.',
    })
    redirect(session.user.role)
  }, emailConflictHandler(setErrors))

  return (
    <AuthCard
      title="Crea tu cuenta"
      description="Es gratis y toma menos de un minuto."
      footer={
        <>
          ¿Ya tienes cuenta?{' '}
          <Link to="/login" className="font-bold text-brand-700 underline-offset-4 hover:underline">
            Inicia sesión
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <RoleChoice value={values.role} onChange={(role) => setField('role', role)} error={errors.role} />
        <div className="grid gap-5 sm:grid-cols-2">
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
        <Input
          label="Correo electrónico"
          name="email"
          type="email"
          icon={Mail}
          autoComplete="email"
          inputMode="email"
          placeholder="tucorreo@ejemplo.com"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
          maxLength={120}
          required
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
        <Input
          label="Contraseña"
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
        <Button type="submit" size="lg" block loading={submitting}>
          Crear cuenta
        </Button>
      </form>
    </AuthCard>
  )
}
