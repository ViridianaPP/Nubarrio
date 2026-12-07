import { Bike, Clock, MapPin, Pencil, Phone, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Alert, Badge, Button, Card, ErrorState, LoadingScreen, PageHeader } from '../../../shared/components'
import { useDocumentTitle } from '../../../shared/hooks/useDocumentTitle'
import { formatCurrency, formatDate, formatPhone } from '../../../shared/utils/format'
import { StoreForm } from '../components/StoreForm'
import { StoreLogo } from '../components/StoreLogo'
import { useSeller } from '../hooks/sellerContext'
import { fromServerDate } from '../utils/dates'

export default function StorePage() {
  useDocumentTitle('Mi tienda')
  const { store, loading, error, reload, setStore, suspended, fromCache } = useSeller()
  const [editing, setEditing] = useState(false)
  const navigate = useNavigate()

  if (loading) return <LoadingScreen label="Cargando tu tienda…" />
  if (store === undefined && error) return <ErrorState error={error} onRetry={reload} />

  if (!store) {
    return (
      <>
        <PageHeader
          eyebrow="Bienvenida"
          title="Abre tu tienda en Nubarrio"
          description="Llena estos datos una sola vez. Después podrás dar de alta tus productos y empezar a vender."
        />
        <StoreForm
          onSaved={(created) => {
            setStore(created)
            navigate('/vendedor', { replace: true })
          }}
        />
      </>
    )
  }

  if (editing && !suspended) {
    return (
      <>
        <PageHeader eyebrow="Mi tienda" title="Editar datos de la tienda" />
        <StoreForm
          store={store}
          onCancel={() => setEditing(false)}
          onSaved={(updated) => {
            setStore(updated)
            setEditing(false)
          }}
        />
      </>
    )
  }

  return (
    <>
      <PageHeader
        eyebrow="Mi tienda"
        title={store.name}
        description="Estos datos los ven tus clientes al buscar tiendas del barrio."
        actions={
          <Button icon={Pencil} onClick={() => setEditing(true)} disabled={suspended}>
            Editar datos
          </Button>
        }
      />
      {fromCache && (
        <Alert tone="warning" className="mb-4">
          Estás viendo los datos guardados en este dispositivo.
        </Alert>
      )}
      <StoreSummary store={store} />
    </>
  )
}

function StoreSummary({ store }) {
  const active = store.status === 'ACTIVE'
  return (
    <div className="grid gap-6 lg:grid-cols-[20rem_minmax(0,1fr)] lg:items-start">
      <Card className="flex flex-col items-center p-6 text-center">
        <StoreLogo store={store} />
        <p className="mt-3 text-xl font-extrabold text-stone-900">{store.name}</p>
        <Badge tone={active ? 'success' : 'danger'} dot className="mt-2">
          {active ? 'Activa' : 'Suspendida'}
        </Badge>
        {store.description && <p className="mt-4 text-sm text-stone-600">{store.description}</p>}
        {store.createdAt && (
          <p className="mt-4 text-xs text-stone-500">En Nubarrio desde {formatDate(fromServerDate(store.createdAt))}</p>
        )}
      </Card>

      <div className="space-y-6">
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-extrabold text-stone-900">Contacto y ubicación</h2>
          <dl className="space-y-4">
            <Detail icon={MapPin} label="Dirección">
              {store.address}
              {store.latitude !== null && store.longitude !== null && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${store.latitude}&mlon=${store.longitude}#map=18/${store.latitude}/${store.longitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block text-sm font-bold text-brand-700 underline underline-offset-2"
                >
                  {Number(store.latitude).toFixed(5)}, {Number(store.longitude).toFixed(5)} · Ver en el mapa
                </a>
              )}
            </Detail>
            <Detail icon={Phone} label="Teléfono">
              {store.phone ? formatPhone(store.phone) : 'Sin teléfono'}
            </Detail>
            <Detail icon={Clock} label="Horario">
              {store.openingHours || 'Sin horario registrado'}
            </Detail>
          </dl>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-extrabold text-stone-900">Entregas</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Modality icon={ShoppingBag} title="Recoger en tienda" enabled={store.pickupEnabled} />
            <Modality
              icon={Bike}
              title="Entrega a domicilio"
              enabled={store.deliveryEnabled}
              detail={store.deliveryEnabled ? `Envío: ${Number(store.deliveryFee) > 0 ? formatCurrency(store.deliveryFee) : 'gratis'}` : null}
            />
          </div>
        </Card>
      </div>
    </div>
  )
}

function Detail({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-5 shrink-0 text-brand-700" aria-hidden="true" />
      <div className="min-w-0">
        <dt className="text-sm font-semibold text-stone-500">{label}</dt>
        <dd className="text-stone-900">{children}</dd>
      </div>
    </div>
  )
}

function Modality({ icon: Icon, title, enabled, detail }) {
  return (
    <div className={`flex items-start gap-3 rounded-xl p-3 ring-1 ring-inset ${enabled ? 'bg-brand-50 ring-brand-200' : 'bg-stone-50 ring-stone-200'}`}>
      <Icon className={`mt-0.5 size-5 shrink-0 ${enabled ? 'text-brand-700' : 'text-stone-400'}`} aria-hidden="true" />
      <div>
        <p className="font-bold text-stone-900">{title}</p>
        <p className="text-sm text-stone-600">{enabled ? detail ?? 'Disponible' : 'No disponible'}</p>
      </div>
    </div>
  )
}
