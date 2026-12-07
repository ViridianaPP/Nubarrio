import { useCallback, useEffect, useRef, useState } from 'react'

/** Formatos soportados, con el nombre de BarcodeDetector y el de ZXing. */
export const SCAN_FORMATS = Object.freeze({
  ean_13: 'EAN_13',
  ean_8: 'EAN_8',
  upc_a: 'UPC_A',
  upc_e: 'UPC_E',
  code_128: 'CODE_128',
  qr_code: 'QR_CODE',
})

export const BARCODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128']
export const QR_FORMATS = ['qr_code']

const NATIVE_INTERVAL_MS = 180

const ERROR_MESSAGES = {
  unsupported: 'Este navegador no permite usar la cámara. Escribe el código a mano.',
  insecure: 'La cámara solo funciona en conexiones seguras (https). Escribe el código a mano.',
  denied:
    'No tenemos permiso para usar la cámara. Actívalo desde el candado de la barra de direcciones o en los ajustes del navegador, o escribe el código a mano.',
  notfound: 'No encontramos una cámara en este dispositivo. Escribe el código a mano.',
  busy: 'La cámara está ocupada por otra app. Ciérrala e inténtalo de nuevo, o escribe el código a mano.',
  generic: 'No pudimos iniciar la cámara. Inténtalo de nuevo o escribe el código a mano.',
}

function toScannerError(error) {
  const kind =
    {
      NotAllowedError: 'denied',
      PermissionDeniedError: 'denied',
      SecurityError: 'denied',
      NotFoundError: 'notfound',
      DevicesNotFoundError: 'notfound',
      OverconstrainedError: 'notfound',
      NotReadableError: 'busy',
      TrackStartError: 'busy',
    }[error?.name] ?? 'generic'
  return { kind, message: ERROR_MESSAGES[kind] }
}

/** BarcodeDetector nativo, si existe y soporta al menos uno de los formatos pedidos. */
async function createNativeDetector(formats) {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) return null
  try {
    const supported = await window.BarcodeDetector.getSupportedFormats()
    const usable = formats.filter((format) => supported.includes(format))
    if (usable.length === 0) return null
    return new window.BarcodeDetector({ formats: usable })
  } catch {
    return null
  }
}

/** Respaldo con ZXing; se descarga solo cuando hace falta. */
async function startZxing(stream, video, formats, onCode) {
  const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
    import('@zxing/browser'),
    import('@zxing/library'),
  ])
  const hints = new Map()
  hints.set(
    DecodeHintType.POSSIBLE_FORMATS,
    formats.map((format) => BarcodeFormat[SCAN_FORMATS[format]]).filter((value) => value !== undefined),
  )
  hints.set(DecodeHintType.TRY_HARDER, true)
  const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 })
  const controls = await reader.decodeFromStream(stream, video, (result) => {
    if (result) onCode(result.getText(), String(BarcodeFormat[result.getBarcodeFormat()] ?? '').toLowerCase())
  })
  return () => controls.stop()
}

function startNative(detector, video, onCode, continuous = false) {
  let timer = null
  let stopped = false
  const tick = async () => {
    if (stopped) return
    try {
      if (video.readyState >= 2) {
        const [found] = await detector.detect(video)
        if (found?.rawValue && !stopped) {
          onCode(found.rawValue, found.format)
          if (!continuous) return
        }
      }
    } catch {
      // Un cuadro fallido no detiene el escaneo.
    }
    if (!stopped) timer = setTimeout(tick, NATIVE_INTERVAL_MS)
  }
  tick()
  return () => {
    stopped = true
    clearTimeout(timer)
  }
}

/**
 * Maneja la cámara y la lectura de códigos. Mientras `active` sea true, abre la cámara
 * (trasera por defecto), decodifica con BarcodeDetector nativo o con ZXing como respaldo
 * y llama `onDetected(code, format)` una sola vez por sesión de escaneo.
 * Con `continuous` la cámara sigue leyendo después de cada código (para escanear varios
 * productos seguidos): el mismo código se ignora durante `repeatDelayMs` para no contarlo dos veces.
 * Al desactivarse o desmontarse apaga la cámara.
 */
export function useCameraScanner({ active, formats, onDetected, continuous = false, repeatDelayMs = 1500 }) {
  const videoRef = useRef(null)
  const onDetectedRef = useRef(onDetected)
  const trackRef = useRef(null)
  const [deviceId, setDeviceId] = useState(null)
  const [session, setSession] = useState(0)
  const [state, setState] = useState({ status: 'idle', error: null, engine: null })
  const [devices, setDevices] = useState([])
  const [torch, setTorch] = useState({ supported: false, on: false })
  const formatsKey = formats.join(',')

  useEffect(() => {
    onDetectedRef.current = onDetected
  }, [onDetected])

  useEffect(() => {
    if (!active) return undefined
    let cancelled = false
    let stream = null
    let stopDecoder = () => {}
    const requested = formatsKey.split(',')

    const stopAll = () => {
      stopDecoder()
      stream?.getTracks().forEach((track) => track.stop())
      trackRef.current = null
      if (videoRef.current) videoRef.current.srcObject = null
    }

    const start = async () => {
      setState({ status: 'starting', error: null, engine: null })
      setTorch({ supported: false, on: false })
      if (typeof window !== 'undefined' && window.isSecureContext === false) {
        setState({ status: 'error', error: { kind: 'insecure', message: ERROR_MESSAGES.insecure }, engine: null })
        return
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setState({ status: 'error', error: { kind: 'unsupported', message: ERROR_MESSAGES.unsupported }, engine: null })
        return
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: deviceId
            ? { deviceId: { exact: deviceId } }
            : { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        })
        if (cancelled) return stopAll()

        const video = videoRef.current
        const [track] = stream.getVideoTracks()
        trackRef.current = track
        if (video) {
          video.srcObject = stream
          await video.play().catch(() => {})
        }

        const capabilities = track?.getCapabilities?.() ?? {}
        setTorch({ supported: Boolean(capabilities.torch), on: false })
        const all = await navigator.mediaDevices.enumerateDevices().catch(() => [])
        if (cancelled) return stopAll()
        setDevices(all.filter((device) => device.kind === 'videoinput'))

        let done = false
        let last = { code: null, at: 0 }
        const handle = (code, format) => {
          if (done || cancelled) return
          if (continuous) {
            const value = String(code).trim()
            const now = Date.now()
            // Evita contar varias veces el mismo código mientras sigue frente a la cámara.
            if (now - last.at < 500 || (value === last.code && now - last.at < repeatDelayMs)) return
            last = { code: value, at: now }
            onDetectedRef.current?.(value, format)
            return
          }
          done = true
          stopDecoder()
          navigator.vibrate?.(80)
          setState((current) => ({ ...current, status: 'detected' }))
          onDetectedRef.current?.(String(code).trim(), format)
        }

        const detector = await createNativeDetector(requested)
        if (cancelled) return stopAll()
        if (detector) {
          stopDecoder = startNative(detector, video, handle, continuous)
          setState({ status: 'scanning', error: null, engine: 'native' })
        } else {
          stopDecoder = await startZxing(stream, video, requested, handle)
          if (cancelled) return stopAll()
          setState({ status: 'scanning', error: null, engine: 'zxing' })
        }
      } catch (error) {
        stopAll()
        if (!cancelled) setState({ status: 'error', error: toScannerError(error), engine: null })
      }
    }

    start()
    return () => {
      cancelled = true
      stopAll()
    }
  }, [active, deviceId, formatsKey, session, continuous, repeatDelayMs])

  const toggleTorch = useCallback(async () => {
    const track = trackRef.current
    if (!track) return
    const next = !torch.on
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] })
      setTorch({ supported: true, on: next })
    } catch {
      setTorch({ supported: false, on: false })
    }
  }, [torch.on])

  /** Vuelve a escanear (después de una lectura o de un error). */
  const restart = useCallback(() => setSession((value) => value + 1), [])

  return { videoRef, ...state, devices, deviceId, setDeviceId, torch, toggleTorch, restart }
}
