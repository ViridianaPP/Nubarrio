import { useEffect } from 'react'
import { selectUser, useSessionStore } from '../../auth'
import { useCartStore } from '../cart/cartStore'

/** Asegura que los carritos del usuario estén cargados desde la base local. */
export function useCartHydration() {
  const userId = useSessionStore(selectUser)?.id
  const hydrated = useCartStore((state) => state.hydrated && state.userId === userId)

  useEffect(() => {
    if (!userId || hydrated) return
    // Carga diferida: IndexedDB solo se descarga cuando el cliente lo necesita.
    import('../cart/cartPersistence').then(({ hydrateCart }) => hydrateCart(userId))
  }, [userId, hydrated])

  return hydrated
}
