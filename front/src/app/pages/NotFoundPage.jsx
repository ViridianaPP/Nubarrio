import { MapPinned } from 'lucide-react'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import { StatusPage } from './StatusPage'

export default function NotFoundPage() {
  useDocumentTitle('Página no encontrada')
  return (
    <StatusPage
      code="404"
      icon={MapPinned}
      title="Esta calle no existe en el barrio"
      description="La página que buscas no está o cambió de lugar. Revisa la dirección o vuelve al inicio."
    />
  )
}
