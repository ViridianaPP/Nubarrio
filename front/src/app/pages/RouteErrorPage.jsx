import { CloudOff, TriangleAlert } from 'lucide-react'
import { isRouteErrorResponse, useRouteError } from 'react-router'
import { Button } from '../../shared/components'
import NotFoundPage from './NotFoundPage'
import { StatusPage } from './StatusPage'

/** Errores inesperados de render o de carga de una ruta (p. ej. sin conexión y sin caché). */
export default function RouteErrorPage() {
  const error = useRouteError()

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFoundPage />

  const offline = typeof navigator !== 'undefined' && !navigator.onLine
  return (
    <StatusPage
      icon={offline ? CloudOff : TriangleAlert}
      title={offline ? 'Esta sección aún no está disponible sin conexión' : 'Algo salió mal'}
      description={
        offline
          ? 'Conéctate a internet una vez para que Nubarrio guarde esta pantalla en tu dispositivo.'
          : 'Ocurrió un error al mostrar esta pantalla. Recarga la página para intentarlo de nuevo.'
      }
    >
      <Button onClick={() => window.location.reload()}>Recargar</Button>
    </StatusPage>
  )
}
