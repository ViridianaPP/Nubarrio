import { ClipboardList, Package, Receipt, UserRound } from 'lucide-react'
import { selectUser, useSessionStore } from '../../auth'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { FeatureCard, FeatureGrid } from '../components/FeatureCard'
import { WelcomeHero } from '../components/WelcomeHero'

export default function SellerHomePage() {
  useDocumentTitle('Mi tienda')
  const user = useSessionStore(selectUser)

  return (
    <>
      <WelcomeHero
        user={user}
        message="Este es el mostrador de tu tienda. Muy pronto podrás vender, surtir y entregar desde aquí."
      />
      <FeatureGrid title="Tu tienda">
        <FeatureCard icon={Receipt} title="Punto de venta" description="Cobra en mostrador, incluso sin internet." />
        <FeatureCard icon={Package} title="Productos e inventario" description="Precios, existencias y alertas de surtido." />
        <FeatureCard icon={ClipboardList} title="Pedidos en línea" description="Prepara pedidos para recoger o a domicilio." />
        <FeatureCard icon={UserRound} title="Mi perfil" description="Actualiza tus datos y tu contraseña." to="/perfil" />
      </FeatureGrid>
    </>
  )
}
