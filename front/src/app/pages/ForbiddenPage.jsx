import { ShieldBan } from 'lucide-react'
import { selectRole, useSessionStore } from '../../modules/auth'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { homePathFor } from '../../shared/utils/roles'
import { StatusPage } from './StatusPage'

export function ForbiddenPage({ standalone = true }) {
  useDocumentTitle('Sin permiso')
  const role = useSessionStore(selectRole)
  return (
    <StatusPage
      standalone={standalone}
      code="403"
      icon={ShieldBan}
      title="No tienes permiso para entrar aquí"
      description="Esta sección es para otro tipo de cuenta. Si crees que es un error, habla con el administrador."
      actionTo={homePathFor(role)}
      actionLabel="Volver a mi inicio"
    />
  )
}

export default ForbiddenPage
