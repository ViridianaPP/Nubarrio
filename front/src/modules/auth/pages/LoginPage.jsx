import { Lock, Mail } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Alert, Button, Input } from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { useForm } from '../../../shared/hooks/useForm'
import { notifyError } from '../../../shared/utils/notify'
import { emailRules, rules } from '../../../shared/utils/validators'
import { AuthCard } from '../components/AuthCard'
import { useAuthRedirect } from '../hooks/useAuthRedirect'
import { login } from '../services/authService'
import { useSessionStore } from '../store/sessionStore'

const INITIAL_VALUES = { email: '', password: '' }
const SCHEMA = {
  email: emailRules,
  password: [rules.required('La contraseña es obligatoria')],
}

export default function LoginPage() {
  useDocumentTitle('Iniciar sesión')
  const startSession = useSessionStore((state) => state.startSession)
  const redirect = useAuthRedirect()
  const [formError, setFormError] = useState(null)
  const { values, errors, submitting, handleChange, handleSubmit } = useForm(INITIAL_VALUES, SCHEMA)

  const onSubmit = handleSubmit(
    async (formValues) => {
      setFormError(null)
      const session = await login(formValues)
      startSession(session)
      toast.success(`¡Hola de nuevo, ${session.user.name}!`)
      redirect(session.user.role)
    },
    (error) => {
      // Credenciales incorrectas o cuenta suspendida: se explica dentro del formulario.
      if (error.status === 401 || error.status === 403) setFormError(error.message)
      else notifyError(error)
    },
  )

  return (
    <AuthCard
      title="Qué gusto verte"
      description="Entra para atender tu tienda o hacer tus pedidos."
      footer={
        <>
          ¿Aún no tienes cuenta?{' '}
          <Link to="/registro" className="font-bold text-brand-700 underline-offset-4 hover:underline">
            Crea una gratis
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-5">
        {formError && <Alert tone="error">{formError}</Alert>}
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
          required
        />
        <Input
          label="Contraseña"
          name="password"
          type="password"
          icon={Lock}
          autoComplete="current-password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          required
        />
        <Button type="submit" size="lg" block loading={submitting}>
          Entrar
        </Button>
      </form>
    </AuthCard>
  )
}
