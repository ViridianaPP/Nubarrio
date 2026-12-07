import { CloudOff, RefreshCw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '../../../shared/components'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { formatRelative } from '../utils/dates'

/** Aviso de que los datos vienen de la copia local, con la antigüedad de la última sincronización. */
export function CacheNotice({ syncedAt, syncing, onRefresh }) {
  const online = useOnlineStatus()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])

  const age = syncedAt ? formatRelative(syncedAt, Math.max(now, syncedAt)) : null

  if (!online) {
    return (
      <div role="status" className="flex items-start gap-3 rounded-xl bg-stone-900 px-4 py-3 text-sm text-white">
        <CloudOff className="mt-0.5 size-5 shrink-0 text-accent-300" aria-hidden="true" />
        <p>
          <strong className="font-extrabold">Datos guardados en este dispositivo.</strong>{' '}
          <span className="text-stone-300">
            {age ? `Última sincronización ${age}.` : 'Aún no se han sincronizado los productos.'}
          </span>
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-stone-500">
      <p role="status">{syncing ? 'Sincronizando productos…' : age ? `Sincronizado ${age}` : 'Sin sincronizar'}</p>
      {onRefresh && (
        <Button variant="ghost" icon={RefreshCw} onClick={onRefresh} loading={syncing} className="-my-1">
          Actualizar
        </Button>
      )}
    </div>
  )
}
