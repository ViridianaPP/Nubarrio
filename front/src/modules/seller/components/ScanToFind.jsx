import { ScanBarcode } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Button, ConfirmDialog, Scanner } from '../../../shared/components'
import { notifyError } from '../../../shared/utils/notify'
import { lookupByBarcode, validateBarcode } from '../services/productLookup'

/**
 * Botón "Escanear": lee un código y abre el producto. Si no existe, ofrece crearlo
 * con ese código (si `canCreate`).
 */
export function ScanToFind({ canCreate = true, variant = 'secondary', label = 'Escanear código' }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [missing, setMissing] = useState(null) // { code, offline }

  const handleDetect = async (code) => {
    setOpen(false)
    try {
      const { product, offline } = await lookupByBarcode(code)
      if (product) {
        navigate(`/vendedor/productos/${product.id}`)
        return
      }
      if (canCreate) setMissing({ code, offline })
      else toast.info(`No encontramos un producto con el código ${code}`)
    } catch (error) {
      notifyError(error)
    }
  }

  return (
    <>
      <Button variant={variant} icon={ScanBarcode} onClick={() => setOpen(true)}>
        {label}
      </Button>
      <Scanner
        open={open}
        onClose={() => setOpen(false)}
        onDetect={handleDetect}
        title="Buscar por código"
        description="Apunta la cámara al código de barras del producto."
        validateManual={validateBarcode}
      />
      <ConfirmDialog
        open={Boolean(missing)}
        title="Producto no encontrado"
        description={
          missing?.offline
            ? `El código ${missing?.code} no está en los datos guardados en este dispositivo. ¿Quieres darlo de alta? (Necesitas internet para guardarlo.)`
            : `No tienes un producto con el código ${missing?.code}. ¿Quieres darlo de alta con este código?`
        }
        confirmLabel="Crear producto"
        onCancel={() => setMissing(null)}
        onConfirm={() => {
          navigate(`/vendedor/productos/nuevo?codigo=${encodeURIComponent(missing.code)}`)
          setMissing(null)
        }}
      />
    </>
  )
}
