import { ClipboardList, Store, Tags, Users } from 'lucide-react'
import { selectUser, useSessionStore } from '../../auth'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { FeatureCard, FeatureGrid } from '../components/FeatureCard'
import { WelcomeHero } from '../components/WelcomeHero'

export default function AdminHomePage() {
  useDocumentTitle('Inicio')
  const user = useSessionStore(selectUser)

  return (
    <>
      <WelcomeHero user={user} message="Desde aquí cuidas que el barrio funcione: cuentas, tiendas y pedidos." />
      <FeatureGrid title="Administración">
        <FeatureCard
          icon={Users}
          title="Usuarios"
          description="Crea cuentas, cambia roles y suspende accesos."
          to="/admin/usuarios"
        />
        <FeatureCard icon={Store} title="Tiendas" description="Revisa y aprueba las tienditas registradas." />
        <FeatureCard icon={Tags} title="Categorías" description="Organiza el catálogo general de productos." />
        <FeatureCard icon={ClipboardList} title="Pedidos" description="Da seguimiento a los pedidos de todo el barrio." />
      </FeatureGrid>
    </>
  )
}
