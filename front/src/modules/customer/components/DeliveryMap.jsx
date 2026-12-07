import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'

// Ícono propio (HTML) para no depender de las imágenes por defecto de Leaflet, que el bundler no resuelve.
const pinIcon = L.divIcon({
  className: '',
  html: `<span style="display:block;width:36px;height:36px;transform:translate(0,-4px)">
    <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true">
      <path d="M12 2C7.6 2 4 5.5 4 9.9 4 15.5 12 22 12 22s8-6.5 8-12.1C20 5.5 16.4 2 12 2Z" fill="#bc320a" stroke="#fff" stroke-width="1.5"/>
      <circle cx="12" cy="10" r="3.2" fill="#fff"/>
    </svg></span>`,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
})

const storeIcon = L.divIcon({
  className: '',
  html: `<span style="display:flex;width:30px;height:30px;border-radius:9999px;background:#186256;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3);align-items:center;justify-content:center;color:#fff;font:800 12px Nunito,sans-serif">T</span>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
})

const DEFAULT_CENTER = { lat: 19.4326, lng: -99.1332 }

function ClickToMove({ onChange }) {
  useMapEvents({ click: (event) => onChange({ lat: event.latlng.lat, lng: event.latlng.lng }) })
  return null
}

/** Centra el mapa cuando el punto cambia desde fuera (p. ej. "Usar mi ubicación"). */
function FollowValue({ value, focusKey }) {
  const map = useMap()
  useEffect(() => {
    if (value) map.setView([value.lat, value.lng], Math.max(map.getZoom(), 16))
    // Solo cuando cambia focusKey, no en cada arrastre.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, map])
  return null
}

/**
 * Mapa de OpenStreetMap para elegir el punto de entrega: marcador arrastrable y clic para moverlo.
 * `value` y `onChange` usan { lat, lng }.
 */
export default function DeliveryMap({ value, onChange, store, focusKey }) {
  const markerRef = useRef(null)
  const storePoint =
    Number.isFinite(store?.latitude) && Number.isFinite(store?.longitude) ? { lat: store.latitude, lng: store.longitude } : null
  const [initialCenter] = useState(() => value ?? storePoint ?? DEFAULT_CENTER)

  const handlers = useMemo(
    () => ({
      dragend: () => {
        const point = markerRef.current?.getLatLng()
        if (point) onChange({ lat: point.lat, lng: point.lng })
      },
    }),
    [onChange],
  )

  return (
    <MapContainer
      center={[initialCenter.lat, initialCenter.lng]}
      zoom={value || storePoint ? 16 : 12}
      scrollWheelZoom={false}
      className="h-72 w-full rounded-2xl ring-1 ring-stone-900/10 sm:h-80"
      aria-label="Mapa para elegir el punto de entrega"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickToMove onChange={onChange} />
      <FollowValue value={value} focusKey={focusKey} />
      {storePoint && <Marker position={[storePoint.lat, storePoint.lng]} icon={storeIcon} title={store.name} keyboard={false} />}
      {value && (
        <Marker
          position={[value.lat, value.lng]}
          icon={pinIcon}
          draggable
          eventHandlers={handlers}
          ref={markerRef}
          title="Punto de entrega (arrástralo para ajustar)"
        />
      )}
    </MapContainer>
  )
}
