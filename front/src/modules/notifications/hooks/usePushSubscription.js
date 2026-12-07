import { useCallback, useEffect, useState } from 'react'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import {
  disablePush,
  enablePush,
  getBrowserSubscription,
  getVapidPublicKey,
  isPushSupported,
  notificationPermission,
} from '../services/pushService'

/**
 * Estado de las notificaciones push en este dispositivo:
 * status: 'checking' | 'unsupported' | 'disabled' (el servidor no las tiene activas) | 'unknown' (sin conexión)
 *         | 'denied' | 'off' | 'on'
 */
export function usePushSubscription() {
  const online = useOnlineStatus()
  const [state, setState] = useState({ status: isPushSupported() ? 'checking' : 'unsupported', busy: false })

  const check = useCallback(async () => {
    if (!isPushSupported()) return setState({ status: 'unsupported', busy: false })
    try {
      const [{ enabled }, subscription] = await Promise.all([getVapidPublicKey(), getBrowserSubscription()])
      const permission = notificationPermission()
      const status = !enabled ? 'disabled' : permission === 'denied' ? 'denied' : subscription && permission === 'granted' ? 'on' : 'off'
      setState({ status, busy: false })
    } catch (error) {
      setState({ status: error?.offline ? 'unknown' : 'disabled', busy: false })
    }
  }, [])

  useEffect(() => {
    // La consulta inicial actualiza el estado al resolverse (no de forma síncrona).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (online) check()
  }, [online, check])

  const run = async (action) => {
    setState((current) => ({ ...current, busy: true }))
    try {
      await action()
    } finally {
      await check()
    }
  }

  return {
    status: state.status,
    busy: state.busy,
    online,
    enable: () => run(enablePush),
    disable: () => run(disablePush),
  }
}
