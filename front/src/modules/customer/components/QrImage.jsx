import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Skeleton } from '../../../shared/components'
import { cn } from '../../../shared/utils/cn'

/** Código QR generado en el dispositivo (funciona sin conexión). */
export function QrImage({ value, label, className }) {
  const [result, setResult] = useState({ value: null, src: null })

  useEffect(() => {
    let cancelled = false
    QRCode.toDataURL(value, { errorCorrectionLevel: 'M', margin: 2, width: 640, color: { dark: '#000000', light: '#ffffff' } })
      .then((src) => !cancelled && setResult({ value, src }))
      .catch(() => !cancelled && setResult({ value, src: null }))
    return () => {
      cancelled = true
    }
  }, [value])

  if (result.value !== value || !result.src) return <Skeleton className={cn('aspect-square', className)} />
  return <img src={result.src} alt={label} className={cn('aspect-square bg-white [image-rendering:pixelated]', className)} />
}
