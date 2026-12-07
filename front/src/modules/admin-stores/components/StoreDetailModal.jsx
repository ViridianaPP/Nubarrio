import { Ban, CircleCheck, Clock, ExternalLink, Mail, MapPin, Phone, Truck, UserRound } from 'lucide-react'
import { Alert, Button, Modal } from '../../../shared/components'
import { formatCurrency, formatDate, formatPhone, fullName } from '../../../shared/utils/format'
import { mapUrl } from '../../../shared/utils/files'
import { STORE_STATUS } from '../services/storeService'
import { StoreLogo, StoreModalities, StoreStatusBadge } from './StoreBadges'

/** Ficha completa de una tienda con su dueño, ubicación y acción de suspender/reactivar. */
export function StoreDetailModal({ store, onClose, onChangeStatus }) {
  const active = store.status === STORE_STATUS.ACTIVE
  const map = mapUrl(store.latitude, store.longitude)
  const owner = store.owner

  return (
    <Modal
      open
      onClose={onClose}
      title={store.name}
      description={`Registrada el ${formatDate(store.createdAt)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cerrar
          </Button>
          <Button
            variant={active ? 'danger' : 'primary'}
            icon={active ? Ban : CircleCheck}
            onClick={() => onChangeStatus(store)}
          >
            {active ? 'Suspender tienda' : 'Reactivar tienda'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <StoreLogo store={store} size="lg" />
          <div className="min-w-0 space-y-2">
            <StoreStatusBadge status={store.status} />
            <StoreModalities store={store} />
          </div>
        </div>

        {!active && store.suspensionReason && (
          <Alert tone="warning" title="Motivo de la suspensión">
            {store.suspensionReason}
          </Alert>
        )}

        {store.description && <p className="text-stone-700">{store.description}</p>}

        <DetailSection title="Datos de la tienda">
          <DetailRow icon={MapPin} label="Dirección">
            {store.address}
            {map && (
              <a
                href={map}
                target="_blank"
                rel="noreferrer"
                className="mt-1 flex w-fit items-center gap-1.5 font-bold text-brand-700 underline-offset-2 hover:underline"
              >
                Ver en el mapa
                <ExternalLink className="size-4" aria-hidden="true" />
                <span className="sr-only">(se abre en otra pestaña)</span>
              </a>
            )}
          </DetailRow>
          <DetailRow icon={Phone} label="Teléfono">
            {formatPhone(store.phone)}
          </DetailRow>
          <DetailRow icon={Clock} label="Horario">
            {store.openingHours || 'Sin horario registrado'}
          </DetailRow>
          {store.deliveryEnabled && (
            <DetailRow icon={Truck} label="Costo de envío">
              {Number(store.deliveryFee) > 0 ? formatCurrency(store.deliveryFee) : 'Envío gratis'}
            </DetailRow>
          )}
        </DetailSection>

        {owner && (
          <DetailSection title="Dueño">
            <DetailRow icon={UserRound} label="Nombre">
              {fullName(owner)}
              {!owner.active && <span className="ml-2 text-xs font-bold text-red-700">(cuenta suspendida)</span>}
            </DetailRow>
            <DetailRow icon={Mail} label="Correo">
              <a href={`mailto:${owner.email}`} className="break-all text-brand-700 underline-offset-2 hover:underline">
                {owner.email}
              </a>
            </DetailRow>
            <DetailRow icon={Phone} label="Teléfono">
              {formatPhone(owner.phone)}
            </DetailRow>
          </DetailSection>
        )}
      </div>
    </Modal>
  )
}

function DetailSection({ title, children }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-bold tracking-wide text-stone-500 uppercase">{title}</h3>
      <dl className="divide-y divide-stone-100 rounded-2xl bg-cream px-4 ring-1 ring-stone-900/5">{children}</dl>
    </section>
  )
}

function DetailRow({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3 py-3">
      <span className="mt-0.5 flex size-5 shrink-0 justify-center text-stone-400">
        {Icon && <Icon className="size-5" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs font-bold text-stone-500">{label}</dt>
        <dd className="text-stone-800">{children}</dd>
      </div>
    </div>
  )
}
