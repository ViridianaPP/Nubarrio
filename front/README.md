# Nubarrio · Front (PWA)

PWA en React 19 + Vite para las tienditas de barrio: punto de venta, pedidos en línea y entregas, con soporte sin conexión.

## Requisitos

- Node.js 20.19+ (probado con Node 24)
- Backend de `../back` corriendo en `http://localhost:8080`

## Scripts

```bash
npm install
cp .env.example .env   # opcional, VITE_API_URL por defecto es /api
npm run dev            # http://localhost:5173 (proxy /api -> :8080)
npm run build          # genera dist/ con service worker y manifest
npm run preview        # sirve dist/ en http://localhost:4173 (proxy /api -> :8080)
npm run lint
npm run icons          # regenera los íconos PNG de la PWA desde pwa-assets/*.svg
```

## Estructura

```
src/
  app/        router, providers, layouts por rol, guardas y páginas de estado
  modules/    un folder por módulo de negocio (pages, components, services, store)
  shared/     api (axios), components (UI), hooks, db (Dexie) y utils
```

Las páginas nunca usan axios directo: cada módulo expone sus servicios en `services/`.
