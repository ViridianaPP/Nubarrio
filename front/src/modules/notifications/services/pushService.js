import { http } from '../../../shared/api'

/**
 * Suscripción Web Push del dispositivo. El navegador guarda la suscripción en el service worker;
 * el back guarda el endpoint y las llaves para enviar los avisos del usuario con sesión.
 */

export function isPushSupported() {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

/** 'default' | 'granted' | 'denied' | 'unsupported' */
export function notificationPermission() {
  return isPushSupported() ? Notification.permission : 'unsupported'
}

/** GET /api/public/push/vapid-public-key -> { enabled, publicKey } */
export async function getVapidPublicKey({ signal } = {}) {
  const { data } = await http.get('/public/push/vapid-public-key', { signal, skipAuth: true })
  return { enabled: Boolean(data?.enabled && data?.publicKey), publicKey: data?.publicKey ?? null }
}

/** Espera el service worker activo (con un límite, por si no se registró, p. ej. en desarrollo). */
async function readyRegistration(timeoutMs = 8000) {
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('La app todavía no termina de instalarse. Recarga la página e intenta de nuevo.')), timeoutMs),
    ),
  ])
}

/** Suscripción actual del navegador (o null). */
export async function getBrowserSubscription() {
  if (!isPushSupported()) return null
  const registration = await navigator.serviceWorker.getRegistration()
  return (await registration?.pushManager.getSubscription()) ?? null
}

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (char) => char.charCodeAt(0))
}

const sameKey = (subscription, publicKey) => {
  const current = subscription.options?.applicationServerKey
  if (!current) return true
  const expected = urlBase64ToUint8Array(publicKey)
  const actual = new Uint8Array(current)
  return actual.length === expected.length && actual.every((byte, index) => byte === expected[index])
}

/**
 * Pide permiso, se suscribe con la llave VAPID del servidor y registra la suscripción en el back.
 * Lanza Error con un mensaje para la usuaria si algo lo impide.
 */
export async function enablePush() {
  if (!isPushSupported()) throw new Error('Este navegador no admite notificaciones push.')
  const { enabled, publicKey } = await getVapidPublicKey()
  if (!enabled) throw new Error('Las notificaciones push no están disponibles por ahora.')

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    throw new Error(
      permission === 'denied'
        ? 'Bloqueaste las notificaciones. Puedes permitirlas desde la configuración del sitio en tu navegador.'
        : 'No se activaron las notificaciones.',
    )
  }

  const registration = await readyRegistration()
  let subscription = await registration.pushManager.getSubscription()
  // Si el servidor cambió de llaves, la suscripción anterior ya no sirve.
  if (subscription && !sameKey(subscription, publicKey)) {
    await subscription.unsubscribe().catch(() => {})
    subscription = null
  }
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    })
  }
  const { endpoint, keys } = subscription.toJSON()
  await http.post('/push/subscriptions', { endpoint, keys })
  return subscription
}

/** Quita la suscripción del back y del navegador. */
export async function disablePush() {
  const subscription = await getBrowserSubscription()
  if (!subscription) return
  await http.delete('/push/subscriptions', { data: { endpoint: subscription.endpoint } })
  await subscription.unsubscribe().catch(() => {})
}

/**
 * Al cerrar sesión: el token ya se borró de la sesión, así que se usa el anterior para avisar al back.
 * Después se anula la suscripción del navegador para que nadie más reciba los avisos de esa cuenta.
 * Nunca lanza errores (sin conexión el back la eliminará cuando el servicio push la reporte vencida).
 */
export async function removePushOnLogout(previousToken) {
  try {
    const subscription = await getBrowserSubscription()
    if (!subscription) return
    if (previousToken && navigator.onLine) {
      await http
        .delete('/push/subscriptions', {
          data: { endpoint: subscription.endpoint },
          headers: { Authorization: `Bearer ${previousToken}` },
        })
        .catch(() => {})
    }
    await subscription.unsubscribe().catch(() => {})
  } catch {
    // Sin service worker o sin permiso: no hay nada que limpiar.
  }
}
