import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { MapContainer, Marker, TileLayer } from 'react-leaflet'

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

const MAX_FIT_METERS = 15000

/** Mapa de solo lectura con el punto de entrega (y la tienda, si tiene ubicación). Se carga diferido. */
export default function DeliveryPointMap({ latitude, longitude, store }) {
  const point = [latitude, longitude]
  const hasStore = Number.isFinite(store?.latitude) && Number.isFinite(store?.longitude)
  // La tienda solo se encuadra si está cerca; si no, el punto de entrega quedaría muy pequeño.
  const storePoint = hasStore && L.latLng(point).distanceTo([store.latitude, store.longitude]) < MAX_FIT_METERS ? [store.latitude, store.longitude] : null
  const bounds = storePoint ? L.latLngBounds([point, storePoint]).pad(0.25) : null

  return (
    <MapContainer
      // Con center y zoom, react-leaflet ignora bounds: se usa uno u otro.
      center={bounds ? undefined : point}
      zoom={bounds ? undefined : 16}
      bounds={bounds ?? undefined}
      maxZoom={18}
      scrollWheelZoom={false}
      className="h-64 w-full rounded-2xl ring-1 ring-stone-900/10 sm:h-72"
      aria-label="Mapa con el punto de entrega"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {storePoint && <Marker position={storePoint} icon={storeIcon} title={store.name} keyboard={false} />}
      <Marker position={point} icon={pinIcon} title="Punto de entrega" keyboard={false} />
    </MapContainer>
  )
}
