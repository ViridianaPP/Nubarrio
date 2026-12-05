import { Compass, QrCode, ShoppingBag, UserRound } from 'lucide-react'
import { selectUser, useSessionStore } from '../../auth'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { FeatureCard, FeatureGrid } from '../components/FeatureCard'
import { WelcomeHero } from '../components/WelcomeHero'

export default function CustomerHomePage() {
  useDocumentTitle('Inicio')
  const user = useSessionStore(selectUser)

  return (
    <>
      <WelcomeHero
        user={user}
        message="Muy pronto podrás pedirle a las tienditas de tu barrio y recoger o recibir en casa."
      />
      <FeatureGrid title="Lo que viene">
        <FeatureCard icon={Compass} title="Explorar tiendas" description="Descubre las tienditas cerca de ti." />
        <FeatureCard icon={ShoppingBag} title="Mis pedidos" description="Sigue tus pedidos paso a paso." />
        <FeatureCard icon={QrCode} title="Entrega con QR" description="Muestra tu código al recoger o recibir." />
        <FeatureCard icon={UserRound} title="Mi perfil" description="Actualiza tus datos y tu contraseña." to="/perfil" />
      </FeatureGrid>
    </>
  )
}
