import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { cn } from '../utils/cn'
import { IconButton } from './Button'

/**
 * Diálogo modal sobre <dialog> nativo: atrapa el foco, cierra con Esc y devuelve
 * el foco al elemento que lo abrió. En móvil se muestra como hoja inferior.
 */
export function Modal({ open, onClose, title, description, children, footer, size = 'md', dismissible = true }) {
  const dialogRef = useRef(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const handleCancel = (event) => {
    event.preventDefault()
    if (dismissible) onClose?.()
  }

  const handleBackdropClick = (event) => {
    if (dismissible && event.target === dialogRef.current) onClose?.()
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      className={cn(
        'm-0 mt-auto w-full max-w-none bg-transparent p-0 backdrop:bg-stone-950/45 backdrop:backdrop-blur-[2px]',
        'sm:m-auto sm:px-4',
        size === 'sm' ? 'sm:max-w-md' : 'sm:max-w-lg',
      )}
    >
      {open && (
        <div className="flex max-h-[92dvh] animate-pop-in flex-col rounded-t-3xl bg-white shadow-pop sm:rounded-3xl">
          <div className="flex items-start gap-3 px-5 pt-5 pb-3 sm:px-6">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-lg font-extrabold text-stone-900">
                {title}
              </h2>
              {description && (
                <p id={descriptionId} className="mt-1 text-sm text-stone-600">
                  {description}
                </p>
              )}
            </div>
            {dismissible && <IconButton icon={X} label="Cerrar" onClick={onClose} className="-mt-1.5 -mr-2" />}
          </div>
          <div className="overflow-y-auto px-5 pb-5 sm:px-6">{children}</div>
          {footer && (
            <div className="flex flex-col-reverse gap-2 border-t border-stone-100 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end sm:px-6">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}
