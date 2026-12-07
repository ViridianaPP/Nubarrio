import { Clock, LocateFixed, MapPin, Phone } from 'lucide-react'
import { useCallback, useState } from 'react'
import { toast } from 'sonner'
import { AddressLookupStatus, Alert, Button, Card, ImageUpload, Input } from '../../../shared/components'
import { useForm } from '../../../shared/hooks/useForm'
import { useOnlineStatus } from '../../../shared/hooks/useOnlineStatus'
import { useReverseGeocode } from '../../../shared/hooks/useReverseGeocode'
import { notifySuccess } from '../../../shared/utils/notify'
import { rules } from '../../../shared/utils/validators'
import { createMyStore, updateMyStore } from '../services/storeService'
import { TextArea } from './TextArea'
import { ToggleField } from './ToggleField'

const MONEY_REGEX = /^\d{1,10}(\.\d{1,2})?$/

const coordinate = (min, max, message) => (value) => {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isFinite(number) && number >= min && number <= max ? null : message
}

const SCHEMA = {
  name: [
    rules.required('El nombre de la tienda es obligatorio'),
    rules.maxLength(120, 'El nombre de la tienda no debe exceder 120 caracteres'),
  ],
  description: [rules.maxLength(500, 'La descripción no debe exceder 500 caracteres')],
  phone: [rules.phone()],
  address: [rules.required('La dirección es obligatoria'), rules.maxLength(255, 'La dirección no debe exceder 255 caracteres')],
  latitude: [
    coordinate(-90, 90, 'La latitud debe estar entre -90 y 90'),
    (value, values) => (value === '' && values.longitude !== '' ? 'Escribe también la latitud' : null),
  ],
  longitude: [
    coordinate(-180, 180, 'La longitud debe estar entre -180 y 180'),
    (value, values) => (value === '' && values.latitude !== '' ? 'Escribe también la longitud' : null),
  ],
  openingHours: [rules.maxLength(255, 'El horario no debe exceder 255 caracteres')],
  pickupEnabled: [
    (value, values) => (value || values.deliveryEnabled ? null : 'Elige al menos una forma de entrega'),
  ],
  deliveryFee: [
    rules.required('El costo de envío es obligatorio'),
    (value) => (MONEY_REGEX.test(String(value).trim()) ? null : 'Escribe un costo válido, con máximo 2 decimales'),
  ],
}

/** Coordenada completa y dentro de rango (no a medio escribir, como "18." o "-"). */
const isCoordinate = (value, limit) =>
  /^-?\d{1,3}\.\d{4,}$/.test(String(value)) && Math.abs(Number(value)) <= limit

const toFormValues = (store) => ({
  name: store?.name ?? '',
  description: store?.description ?? '',
  phone: store?.phone ?? '',
  address: store?.address ?? '',
  latitude: store?.latitude ?? '',
  longitude: store?.longitude ?? '',
  logoUrl: store?.logoUrl ?? null,
  openingHours: store?.openingHours ?? '',
  pickupEnabled: store?.pickupEnabled ?? true,
  deliveryEnabled: store?.deliveryEnabled ?? false,
  deliveryFee: store?.deliveryFee !== undefined && store?.deliveryFee !== null ? String(store.deliveryFee) : '0',
})

const GEO_ERRORS = {
  1: 'No diste permiso para usar tu ubicación. Actívalo en el navegador o escribe las coordenadas.',
  2: 'No pudimos obtener tu ubicación. Revisa que el GPS esté encendido.',
  3: 'Tardó demasiado en obtener tu ubicación. Inténtalo de nuevo.',
}

/** Alta (onboarding) y edición de la tienda del vendedor. */
export function StoreForm({ store, onSaved, onCancel }) {
  const isEdit = Boolean(store)
  const online = useOnlineStatus()
  const [uploading, setUploading] = useState(false)
  const [locating, setLocating] = useState(false)
  const { values, errors, submitting, setField, handleChange, handleSubmit } = useForm(toFormValues(store), SCHEMA)
  const setAddress = useCallback((text) => setField('address', text), [setField])
  const geocoder = useReverseGeocode({ value: values.address, onChange: setAddress })

  const onSubmit = handleSubmit(async (formValues) => {
    const { data, message } = isEdit ? await updateMyStore(formValues) : await createMyStore(formValues)
    notifySuccess(message)
    onSaved(data)
  })

  const fillMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error('Tu navegador no permite obtener la ubicación. Escribe las coordenadas.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setField('latitude', coords.latitude.toFixed(6))
        setField('longitude', coords.longitude.toFixed(6))
        geocoder.lookup({ lat: coords.latitude, lng: coords.longitude }, { immediate: true })
        setLocating(false)
        toast.success('Ubicación agregada', { description: `Precisión aproximada: ${Math.round(coords.accuracy)} m` })
      },
      (geoError) => {
        setLocating(false)
        toast.error(GEO_ERRORS[geoError.code] ?? GEO_ERRORS[2])
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  }

  const numericSetter = (name, pattern) => (event) => {
    const next = event.target.value.replace(',', '.')
    if (next === '' || pattern.test(next)) setField(name, next)
  }

  // Al escribir coordenadas válidas, busca la dirección cuando dejan de cambiar.
  const coordinateSetter = (name, pattern) => (event) => {
    numericSetter(name, pattern)(event)
    const next = { latitude: values.latitude, longitude: values.longitude, [name]: event.target.value.replace(',', '.') }
    const complete = isCoordinate(next.latitude, 90) && isCoordinate(next.longitude, 180)
    // Con un par incompleto (a medio escribir) se cancela la búsqueda pendiente.
    geocoder.lookup(complete ? { lat: Number(next.latitude), lng: Number(next.longitude) } : null)
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <Card className="p-5 sm:p-6">
        <SectionTitle step={1} title="Datos de la tienda" description="Así te verán tus clientes." />
        <div className="space-y-4">
          <ImageUpload
            label="Logo (opcional)"
            value={values.logoUrl}
            onChange={(url) => setField('logoUrl', url)}
            onUploadingChange={setUploading}
            shape="circle"
          />
          <Input
            label="Nombre de la tienda"
            name="name"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
            maxLength={120}
            placeholder="Ej. Abarrotes Doña Lupe"
            required
          />
          <TextArea
            label="Descripción (opcional)"
            name="description"
            value={values.description}
            onChange={handleChange}
            error={errors.description}
            maxLength={500}
            placeholder="¿Qué vendes? Ej. Abarrotes, frutas y verduras, recargas."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Teléfono (opcional)"
              name="phone"
              type="tel"
              icon={Phone}
              inputMode="numeric"
              placeholder="10 dígitos"
              value={values.phone}
              onChange={(event) => setField('phone', event.target.value.replace(/\D/g, '').slice(0, 10))}
              error={errors.phone}
            />
            <Input
              label="Horario (opcional)"
              name="openingHours"
              icon={Clock}
              placeholder="Ej. Lun a Sáb 8:00 a 21:00"
              value={values.openingHours}
              onChange={handleChange}
              error={errors.openingHours}
              maxLength={255}
            />
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle
          step={2}
          title="Ubicación"
          description="Ayuda a los clientes del barrio a encontrarte y a calcular las entregas."
        />
        <div className="space-y-4">
          <Input
            label="Dirección"
            name="address"
            icon={MapPin}
            value={values.address}
            onChange={handleChange}
            error={errors.address}
            maxLength={255}
            placeholder="Calle, número, colonia y municipio"
            required
          />
          <AddressLookupStatus
            loading={geocoder.loading}
            suggestion={geocoder.suggestion}
            onApply={geocoder.applySuggestion}
            autofilled={geocoder.autofilled}
          />
          <div className="rounded-2xl bg-cream p-4 ring-1 ring-stone-900/5">
            <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-stone-600">
                Estando en tu tienda, toca el botón para tomar las coordenadas del GPS. También puedes escribirlas.
              </p>
              <Button variant="secondary" icon={LocateFixed} onClick={fillMyLocation} loading={locating} className="shrink-0">
                Usar mi ubicación
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Latitud"
                name="latitude"
                inputMode="decimal"
                placeholder="18.850000"
                value={values.latitude}
                onChange={coordinateSetter('latitude', /^-?\d{0,2}(\.\d{0,8})?$/)}
                error={errors.latitude}
              />
              <Input
                label="Longitud"
                name="longitude"
                inputMode="decimal"
                placeholder="-99.200000"
                value={values.longitude}
                onChange={coordinateSetter('longitude', /^-?\d{0,3}(\.\d{0,8})?$/)}
                error={errors.longitude}
              />
            </div>
            {values.latitude !== '' && values.longitude !== '' && !errors.latitude && !errors.longitude && (
              <a
                href={`https://www.openstreetmap.org/?mlat=${values.latitude}&mlon=${values.longitude}#map=18/${values.latitude}/${values.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex min-h-11 items-center text-sm font-bold text-brand-700 underline underline-offset-2"
              >
                Ver en el mapa (se abre en otra pestaña)
              </a>
            )}
          </div>
        </div>
      </Card>

      <Card className="p-5 sm:p-6">
        <SectionTitle step={3} title="Entregas" description="Elige cómo reciben sus compras tus clientes." />
        <div className="space-y-3">
          <ToggleField
            name="pickupEnabled"
            label="Recoger en tienda"
            description="El cliente pasa por su pedido y lo valida con un código QR."
            checked={values.pickupEnabled}
            onChange={(checked) => setField('pickupEnabled', checked)}
          />
          <ToggleField
            name="deliveryEnabled"
            label="Entrega a domicilio"
            description="Tú llevas el pedido a la dirección del cliente."
            checked={values.deliveryEnabled}
            onChange={(checked) => {
              setField('deliveryEnabled', checked)
              // Vuelve a escribir el valor para limpiar el error "elige al menos una".
              if (checked) setField('pickupEnabled', values.pickupEnabled)
            }}
          />
          {errors.pickupEnabled && (
            <Alert tone="error">{errors.pickupEnabled}</Alert>
          )}
          {values.deliveryEnabled && (
            <Input
              label="Costo de envío"
              name="deliveryFee"
              inputMode="decimal"
              hint="Escribe 0 si el envío es gratis."
              value={values.deliveryFee}
              onChange={numericSetter('deliveryFee', /^\d{0,10}(\.\d{0,2})?$/)}
              error={errors.deliveryFee}
              className="sm:max-w-xs"
              required
            />
          )}
        </div>
      </Card>

      {!online && (
        <Alert tone="warning" title="Sin conexión">
          Para guardar tu tienda necesitas internet. Tus datos siguen en el formulario.
        </Alert>
      )}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={submitting}>
            Cancelar
          </Button>
        )}
        <Button type="submit" size="lg" loading={submitting} disabled={uploading}>
          {isEdit ? 'Guardar cambios' : 'Crear mi tienda'}
        </Button>
      </div>
    </form>
  )
}

function SectionTitle({ step, title, description }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <span
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent-100 text-sm font-extrabold text-accent-800"
        aria-hidden="true"
      >
        {step}
      </span>
      <div>
        <h2 className="text-lg font-extrabold text-stone-900">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-stone-600">{description}</p>}
      </div>
    </div>
  )
}
