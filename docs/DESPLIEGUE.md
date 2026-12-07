# Despliegue de Nubarrio en la EC2 compartida

Nubarrio vive en una ruta de los dominios compartidos del integrador:

| Ambiente | Rama | URL | Proyecto compose |
|---|---|---|---|
| Pruebas | `test` | https://leocrisvi-test.duckdns.org/nubarrio/ | `nubarrio-test` |
| Producción | `prod` | https://leocrisvi.duckdns.org/nubarrio/ | `nubarrio-prod` |
| Desarrollo | `develop` | (no se despliega: solo pruebas y build) | — |

Flujo de ramas (cláusula 7): `main` (subida inicial, congelada) → `develop` → PR → `test` → PR → `prod`.

## 1. Arquitectura

```
Internet :443 ─> nginx compartido (~/environment) ─┬─ /gc-confort/ ─red proxy─> gc-prod-front
                                                   ├─ /nubarrio/   ─red proxy─> nubarrio-prod-front ─┐
                                                   └─ /            ─> lista de proyectos             │
Internet :80  ─> nginx compartido: reto de Let's Encrypt; lo demás redirige a https://              │
                                                                                                     │
   ┌──────────────────────── proyecto compose nubarrio-prod (igual para nubarrio-test) ─────────────┘
   │
   │  front (nginx interno, :80, sin puertos en el host)
   │    ├─ /, /assets/..., /sw.js ...   -> archivos de la PWA (dist/)
   │    └─ /api/...                    -> http://back:8080  (red default del compose)
   │
   │  back (Spring Boot, :8080, -Xmx384m)  -> volumen "uploads" (/app/uploads)
   │    └─ jdbc:mysql://mysql:3306/nubarrio
   │
   │  mysql (8.0, buffer pool 128M, performance_schema OFF) -> volumen "mysql-data"
   └──────────────────────────────────────────────────────────────────────────────
```

- El nginx compartido **quita el prefijo** `/nubarrio/`: el front recibe `/`, `/assets/...` y `/api/...`.
- El navegador sí ve `/nubarrio/...`, por eso el front se compila con `VITE_BASE=/nubarrio/` y
  `VITE_API_URL=/nubarrio/api` (build args en `docker-compose.yml`).
- Página y API comparten origen; el nginx interno reenvía `/api/` al back. Ningún contenedor
  publica puertos en el host (cláusula 4).
- Solo el servicio `front` entra a la red externa `proxy`, con el alias `${PROYECTO}-front`
  (`nubarrio-test-front` o `nubarrio-prod-front`). El back y MySQL quedan en la red interna.

### Archivos de infraestructura

| Archivo | Qué hace |
|---|---|
| `back/Dockerfile` | Compila con el Maven wrapper (caché de `~/.m2`) y corre el jar en un JRE 21 alpine, usuario no root, `HEALTHCHECK` a `/actuator/health`. |
| `front/Dockerfile` | Compila la PWA con Node 24 (`VITE_BASE`, `VITE_API_URL`) y la sirve con nginx alpine. |
| `front/nginx.conf` | nginx interno: SPA con fallback a `index.html`, `/api/` al back (6 MB de cuerpo), caché larga en `/assets/`, sin caché en `index.html`, `sw.js`, `registerSW.js` y `manifest.webmanifest`, gzip y `/healthz`. |
| `docker-compose.yml` | `mysql`, `back`, `front`; volúmenes con nombre, healthchecks, límites de memoria, red `proxy` externa, sin `ports:`. |
| `.env.example` | Todas las variables que necesita el compose (plantilla del `.env` de cada ambiente). |
| `Jenkinsfile` | Pipeline declarativo: pruebas, lint, build y despliegue según la rama. |

### Memoria por ambiente

| Servicio | Límite (`mem_limit`) | Ajustes |
|---|---|---|
| mysql | 448 MB | `--innodb-buffer-pool-size=128M --performance-schema=OFF` |
| back | 640 MB | `-Xmx384m`, metaspace 192 MB, SerialGC |
| front | 64 MB | nginx estático |

Medido en local con `docker stats --no-stream` recién arrancado: mysql ~226 MB, back ~312 MB,
front ~12 MB, es decir **~0.55 GB por ambiente** (con uso real el back sube hacia su límite).

## 2. Cómo se despliega cada ambiente

El `Jenkinsfile` hace, en orden:

1. **Checkout**: toma la rama de `GIT_BRANCH` (llega como `origin/test`) y le quita `origin/`.
   Si no es `develop`, `test` o `prod`, el build falla.
2. **Test back**: `./mvnw -B test` dentro de un contenedor `maven:3.9-eclipse-temurin-21`, con la
   caché de Maven en el volumen `nubarrio-m2`. Así no depende de que el host tenga JDK 21 y
   las dependencias no se descargan en cada build. Al terminar devuelve la propiedad de
   `back/target` al usuario de Jenkins para que pueda limpiar el workspace.
3. **Lint y build front**: `npm ci && npm run lint && npm run build` dentro de `node:24-alpine`,
   con la caché de npm en el volumen `nubarrio-npm`.
4. **Deploy** (solo `test` y `prod`): con la credencial `nubarrio-env-<rama>` ejecuta
   ```bash
   export PROYECTO=nubarrio-<rama>
   docker compose -p "$PROYECTO" --env-file "$ENV_FILE" up -d --build --remove-orphans
   ```
   espera hasta 5 minutos a que los tres contenedores estén `healthy`, hace la prueba de humo
   desde dentro del front (no hay puertos en el host):
   ```bash
   docker compose -p "$PROYECTO" --env-file "$ENV_FILE" exec -T front wget -qO- http://127.0.0.1/
   docker compose -p "$PROYECTO" --env-file "$ENV_FILE" exec -T front wget -qO- http://127.0.0.1/api/public/categories
   ```
   y al final borra **solo** las imágenes huérfanas de Nubarrio:
   `docker image prune -f --filter label=com.nubarrio.project=nubarrio`.

El pipeline usa `disableConcurrentBuilds()` y un `timeout` de 40 minutos. Para respetar la regla
de "builds de uno en uno" entre proyectos, no lances a mano test y prod al mismo tiempo.

### Despliegue manual (solo si Jenkins no está disponible)

```bash
cd <clon del repo en la rama prod>
export PROYECTO=nubarrio-prod
docker compose -p "$PROYECTO" --env-file /ruta/segura/nubarrio-prod.env up -d --build
docker compose -p "$PROYECTO" --env-file /ruta/segura/nubarrio-prod.env ps
```

Nunca uses `docker compose down -v` sin `-p nubarrio-<rama>`, ni `docker system prune -a` o
`docker volume prune`: borran cosas de los otros proyectos.

## 3. Variables de entorno

Todas están en `.env.example`. Cada ambiente tiene su propio `.env` (contraseñas distintas en
test y prod), que **no** se sube al repo: vive en Jenkins como credencial Secret file.

| Variable | Uso |
|---|---|
| `MYSQL_ROOT_PASSWORD` | Contraseña de root del contenedor MySQL. |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Base y usuario que crea MySQL y con los que se conecta el back. `DB_USER` no puede ser `root`. |
| `DB_HOST`, `DB_PORT` | Fijos en el compose (`mysql`, `3306`); se dejan en el `.env` solo como referencia. |
| `JWT_SECRET`, `JWT_EXPIRATION_MS` | Firma y vigencia de los tokens. Secreto de 32 caracteres o más (`openssl rand -base64 48`). |
| `CORS_ALLOWED_ORIGINS` | `https://leocrisvi.duckdns.org,https://leocrisvi-test.duckdns.org`. |
| `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_NAME` | Superadmin que se crea al arrancar si no existe. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Web Push. Vacías = push desactivado. |
| `PROYECTO` | **No va en el `.env`**: lo exporta el Jenkinsfile (`nubarrio-test` / `nubarrio-prod`). |

`UPLOAD_DIR` la fija el compose en `/app/uploads`, dentro del volumen `uploads`.

### Generar las llaves VAPID

En cualquier equipo con Node:

```bash
npx web-push generate-vapid-keys
```

Copia `Public Key` en `VAPID_PUBLIC_KEY` y `Private Key` en `VAPID_PRIVATE_KEY`. Se recomienda un
par distinto por ambiente. `VAPID_SUBJECT` es un contacto: `mailto:correo@dominio`.

## 4. Pasos en Jenkins (una sola vez)

Jenkins: `http://34.202.187.146:8080` (el usuario lo da Cris). El usuario `jenkins` del host ya
debe poder usar Docker (grupo `docker`), porque así trabaja GC-Confort.

### 4.1 Credenciales

Manage Jenkins → Credentials → System → Global credentials → **Add Credentials**:

1. Kind **Secret file**, ID `nubarrio-env-test`, archivo: el `.env` de test (hecho a partir de
   `.env.example`), descripción "Nubarrio .env test".
2. Kind **Secret file**, ID `nubarrio-env-prod`, archivo: el `.env` de prod, con contraseñas y
   `JWT_SECRET` distintos a los de test.
3. Si el repo es privado: Kind **Username with password**, ID `nubarrio-github`, usuario de
   GitHub y como contraseña un *fine-grained token* con permiso de solo lectura a *Contents*
   del repo. No va en el Jenkinsfile.

### 4.2 Jobs

New Item → nombre `nubarrio-test` → **Pipeline** → OK:

- *Build Triggers*: marca **GitHub hook trigger for GITScm polling**.
- *Pipeline*: Definition **Pipeline script from SCM** → SCM **Git**
  - Repository URL: la URL HTTPS del repo.
  - Credentials: `nubarrio-github` (solo si es privado).
  - Branches to build: `*/test`
  - Script Path: `Jenkinsfile`
- Guarda.

Repite con `nubarrio-prod` y Branches to build `*/prod`.

Opcional: un tercer job `nubarrio-develop` con `*/develop` para correr pruebas y build en cada
push a develop (el Jenkinsfile no despliega en esa rama).

Lanza el primer build de cada job con **Build Now**; los siguientes los dispara el webhook.

### 4.3 Webhook de GitHub

Repo → Settings → Webhooks → **Add webhook**:

- Payload URL: `http://34.202.187.146:8080/github-webhook/` (la `/` final es obligatoria).
- Content type: `application/json`.
- Evento: **Just the push event**. Activo.

Un solo webhook sirve para todos los jobs. Revisa en *Recent Deliveries* que el ping dé 200.

### 4.4 Protección de ramas

Repo → Settings → Branches (o Rules → Rulesets) → una regla para `main`, `develop`, `test` y `prod`:

- Require a pull request before merging.
- Block force pushes.
- Restrict deletions.

`main` se queda congelada después de la subida inicial.

## 5. Bloque para el nginx compartido (pasárselo a Cris)

En `~/environment/nginx/default.conf`, dentro del `server` 443 de **leocrisvi.duckdns.org** (prod):

```nginx
location = /nubarrio {
    return 301 /nubarrio/;
}
location /nubarrio/ {
    set $app http://nubarrio-prod-front:80;   # alias del front de prod en la red proxy
    rewrite ^/nubarrio/(.*)$ /$1 break;       # quita el prefijo
    proxy_pass $app;

    client_max_body_size 6m;                  # imágenes de hasta 5 MB (el default de nginx es 1 MB)
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Prefix /nubarrio;
    proxy_read_timeout 60s;
}
```

Y dentro del `server` 443 de **leocrisvi-test.duckdns.org** (test), lo mismo cambiando el alias:

```nginx
location = /nubarrio {
    return 301 /nubarrio/;
}
location /nubarrio/ {
    set $app http://nubarrio-test-front:80;   # alias del front de test en la red proxy
    rewrite ^/nubarrio/(.*)$ /$1 break;
    proxy_pass $app;

    client_max_body_size 6m;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Prefix /nubarrio;
    proxy_read_timeout 60s;
}
```

Notas:

- `client_max_body_size 6m` es necesario: sin él, el nginx compartido rechaza con 413 las
  imágenes de más de 1 MB antes de que lleguen al front.
- Las cabeceras `Cache-Control` las pone el nginx interno del front y el compartido las deja
  pasar; no hace falta configurarlas aquí.
- **Service worker:** el `sw.js` se sirve desde `/nubarrio/sw.js` y se registra con scope
  `/nubarrio/`, que es su propia carpeta, así que **no** hace falta `Service-Worker-Allowed`.
  Solo haría falta si se quisiera un scope más amplio que la carpeta del script (no es el caso).
- Agrega también Nubarrio a la lista HTML del `location = /` de cada `server`.
- Aplicar (guía, sección 4.6):
  ```bash
  cd ~/environment
  cp nginx/default.conf nginx/default.conf.bak-$(date +%F)
  docker compose exec nginx nginx -t        # si falla, NO recargar
  docker compose exec nginx nginx -s reload
  ```

## 6. Verificación en la instancia

```bash
# Puertos abiertos hacia fuera: solo 22, 80, 443 y 8080 (MySQL de Nubarrio NO aparece)
sudo ss -tlnp

# Estado de los contenedores de cada ambiente
docker compose ls --filter name=nubarrio
docker ps --filter "name=nubarrio-" --format 'table {{.Names}}\t{{.Status}}'

# Memoria
docker stats --no-stream $(docker ps -q --filter "name=nubarrio-")

# Que el front esté en la red proxy con su alias
docker network inspect proxy --format '{{range .Containers}}{{.Name}} {{end}}'

# Desde fuera
curl -I https://leocrisvi.duckdns.org/nubarrio/
curl https://leocrisvi.duckdns.org/nubarrio/api/public/categories
curl -I https://leocrisvi-test.duckdns.org/nubarrio/
```

Ver logs de un ambiente (sin bajar nada):

```bash
docker logs --tail 100 nubarrio-prod-back-1
```

## 7. Convivencia en la instancia

- No tocar nada que empiece con `gc-`.
- Sin `ports:` en el compose y sin abrir puertos en el security group.
- Limpieza solo con filtro propio: `docker image prune -f --filter label=com.nubarrio.project=nubarrio`.
- Para borrar un ambiente completo (¡borra su base!): `docker compose -p nubarrio-test --env-file <env> down -v`
  (siempre con `-p`).
- Los volúmenes de caché de CI son `nubarrio-m2` y `nubarrio-npm`.

## 8. Checklist de la rúbrica

- [ ] Ramas `main` (congelada), `develop`, `test` y `prod` protegidas (sección 4.4).
- [x] `back/Dockerfile`, `front/Dockerfile`, `docker-compose.yml` sin `ports` y con la red `proxy`,
      `Jenkinsfile` y `.env.example` en el repo (cláusula 3).
- [ ] Front compilado con la base `/nubarrio/` y API relativa `/nubarrio/api`.
- [ ] Credenciales `nubarrio-env-test` y `nubarrio-env-prod` en Jenkins (y token de GitHub si es privado).
- [ ] Jobs `nubarrio-test` y `nubarrio-prod` con el trigger del webhook; webhook con ping 200.
- [ ] Bloques `location` en los dos `server` 443 del proxy, con `nginx -t` correcto.
- [ ] https://leocrisvi-test.duckdns.org/nubarrio/ y https://leocrisvi.duckdns.org/nubarrio/ cargan,
      con login, API e imágenes funcionando.
- [ ] `sudo ss -tlnp`: solo 22, 80, 443 y 8080 hacia fuera.
- [ ] PWA instalable y con aviso de modo sin conexión (cláusula 6).
