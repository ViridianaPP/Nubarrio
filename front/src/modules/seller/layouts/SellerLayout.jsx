import { Ban } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Outlet } from 'react-router'
import { isOnlineNow, useNetworkStore, selectIsOnline } from '../../../shared/api'
import {
  OUTBOX_STATUS,
  OutboxStatus,
  clearOutbox,
  configureSync,
  onSyncComplete,
  useSyncEngine,
} from '../../../shared/sync'
import { selectUser, useSessionStore } from '../../auth'
import { META, clearSellerData, ensureSellerOwner, getSellerMeta, setSellerMeta } from '../db'
import { SellerContext } from '../hooks/sellerContext'
import { syncProducts } from '../services/productCache'
import { getMyStore } from '../services/storeService'
import { MOVEMENT_OPERATION } from '../sync/inventoryMovements'
import { SALE_OPERATION } from '../pos/sync/sales'

// Importar las ventas del POS registra su procesador: las ventas pendientes se envían desde
// cualquier pantalla del vendedor, no solo desde el punto de venta.
const SELLER_OPERATIONS = [MOVEMENT_OPERATION, SALE_OPERATION]

// La outbox solo envía operaciones del usuario con sesión.
configureSync({ getUserId: () => useSessionStore.getState().user?.id ?? null })

// Al cerrar sesión (o cambiar de usuario) se borran los datos locales del vendedor.
// Las operaciones aún no enviadas se conservan para no perder cambios de inventario:
// se enviarán cuando ese mismo usuario vuelva a entrar.
useSessionStore.subscribe((state, previous) => {
  const previousId = previous.user?.id
  if (previousId === undefined || previousId === null || state.user?.id === previousId) return
  clearSellerData().catch(() => {})
  clearOutbox({ userId: previousId, statuses: [OUTBOX_STATUS.SYNCED, OUTBOX_STATUS.REJECTED] }).catch(() => {})
})

// Cuando se aplican movimientos en el servidor, se refresca la copia de productos.
onSyncComplete(({ synced }) => {
  if (synced > 0) syncProducts().catch(() => {})
})

/** Marco de las pantallas del vendedor: carga su tienda, sincroniza y muestra avisos. */
export default function SellerLayout() {
  const user = useSessionStore(selectUser)
  const userId = user?.id ?? null
  const online = useNetworkStore(selectIsOnline)
  useSyncEngine(Boolean(userId))

  const [state, setState] = useState({ store: undefined, error: null, fromCache: false })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    if (!userId) return undefined
    let cancelled = false
    const controller = new AbortController()
    ;(async () => {
      await ensureSellerOwner(userId)
      const cached = await getSellerMeta(META.STORE)
      if (cached && !cancelled) setState((current) => (current.store === undefined ? { store: cached, error: null, fromCache: true } : current))
      try {
        const store = await getMyStore(null, { signal: controller.signal })
        if (cancelled) return
        await setSellerMeta(META.STORE, store)
        setState({ store, error: null, fromCache: false })
      } catch (error) {
        if (cancelled) return
        setState((current) => (current.store !== undefined ? { ...current, fromCache: true } : { store: undefined, error, fromCache: false }))
      }
    })()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [userId, version, online])

  const hasStore = Boolean(state.store)
  useEffect(() => {
    if (hasStore && online && isOnlineNow()) syncProducts().catch(() => {})
  }, [hasStore, online])

  const setStore = useCallback((store) => {
    setSellerMeta(META.STORE, store)
    setState({ store, error: null, fromCache: false })
  }, [])
  const reload = useCallback(() => setVersion((value) => value + 1), [])

  const suspended = state.store?.status === 'SUSPENDED'
  const value = useMemo(
    () => ({
      ...state,
      userId,
      loading: state.store === undefined && !state.error,
      suspended,
      canWrite: Boolean(state.store) && !suspended,
      setStore,
      reload,
    }),
    [state, userId, suspended, setStore, reload],
  )

  return (
    <SellerContext.Provider value={value}>
      {suspended && <SuspendedNotice reason={state.store.suspensionReason} />}
      <OutboxStatus userId={userId} types={SELLER_OPERATIONS} className="mb-5" />
      <Outlet />
    </SellerContext.Provider>
  )
}

function SuspendedNotice({ reason }) {
  return (
    <section
      role="alert"
      className="mb-6 flex gap-4 rounded-2xl bg-red-700 p-4 text-white shadow-card sm:p-5"
      aria-labelledby="suspended-title"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white/15">
        <Ban className="size-6" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 id="suspended-title" className="text-lg font-extrabold">
          Tu tienda está suspendida
        </h2>
        <p className="mt-1 text-red-50">
          <strong className="font-bold">Motivo:</strong> {reason || 'No se indicó un motivo.'}
        </p>
        <p className="mt-1 text-sm text-red-100">
          Mientras esté suspendida no puedes modificar la tienda, los productos ni el inventario, y los clientes no la
          verán. Comunícate con el administrador de Nubarrio.
        </p>
      </div>
    </section>
  )
}
