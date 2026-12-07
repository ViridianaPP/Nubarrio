# syntax=docker/dockerfile:1

# ---------- Etapa 1: compilación de la PWA con Vite ----------
FROM node:24-alpine AS build
WORKDIR /app

# Ruta pública donde vive la app (/nubarrio/ en la EC2) y URL de la API vista desde el navegador.
ARG VITE_BASE=/
ARG VITE_API_URL=/api
ENV VITE_BASE=${VITE_BASE} \
    VITE_API_URL=${VITE_API_URL}

# Dependencias primero para aprovechar la caché de capas y la de npm.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

COPY . .
RUN npm run build

# ---------- Etapa 2: nginx que sirve la SPA y reenvía /api al back ----------
FROM nginx:1.28-alpine

LABEL com.nubarrio.project="nubarrio" \
      com.nubarrio.component="front" \
      org.opencontainers.image.title="nubarrio-front" \
      org.opencontainers.image.description="PWA de Nubarrio servida con nginx"

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1
