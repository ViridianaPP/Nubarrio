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
                                                   └─ /nubarrio/   ─red proxy─> nubarrio-prod-front ─┐
Internet :80  ─> nginx compartido: reto de Let's Encrypt; lo demás redirige a https://              │
                                                                                                     │
   ┌──────────────────────── proyecto compose nubarrio-prod (igual para nubarrio-test) ─────────────┘
   │
   │  front (nginx interno, :80, sin puertos en el host)       redes: default + proxy
   │    ├─ /, /assets/..., /sw.js ...   -> archivos de la PWA (dist/)
   │    └─ /api/...                    -> http://back:8080  (red default del compose)
   │
   │  back (Spring Boot, :8080, -Xmx256m)  -> volumen "uploads"   redes: default + db
   │    └─ jdbc:mysql://mysql-compartido:3306/nubarrio_prod  (red externa db)
   └──────────────────────────────────────────────────────────────────────────────
                                   │ red db
   ~/environment (de Cris): mysql-compartido (MySQL 8.4) <── gc-*-back, nubarrio-*-back, ...
```

- El nginx compartido **quita el prefijo** `/nubarrio/`: el front recibe `/`, `/assets/...` y `/api/...`.
- El navegador sí ve `/nubarrio/...`, por eso el front se compila con `VITE_BASE=/nubarrio/` y
  `VITE_API_URL=/nubarrio/api` (build args en `docker-compose.yml`).
- Página y API comparten origen; el nginx interno reenvía `/api/` al back. Ningún contenedor
  publica puertos en el host (cláusula 4).
- Solo el `front` entra a la red externa `proxy`, con el alias `${PROYECTO}-front`
  (`nubarrio-test-front` o `nubarrio-prod-front`). Solo el `back` entra a la red externa `db`.
- **Sin MySQL propio en la EC2.** Hay un solo `mysql-compartido` (MySQL 8.4) para los 3 proyectos,
  en `~/environment`, administrado por Cris. Nubarrio usa el usuario `nubarrio` y las bases
  `nubarrio_test` y `nubarrio_prod`, que crea el back al arrancar (`createDatabaseIfNotExist=true`).
  El usuario solo puede ver y crear bases que empiecen con `nubarrio_`.
- El compose no tiene `depends_on` hacia MySQL (no está en él). Si `mysql-compartido` no responde
  cuando arranca el back, Hikari reintenta la conexión cada segundo durante 60 s dentro del mismo
  proceso (`spring.datasource.hikari.initialization-fail-timeout`, ajustable con
  `DB_INIT_TIMEOUT_MS`); si sigue sin base, el back sale y `restart: unless-stopped` lo vuelve a
  lanzar. Así no reinicia la JVM cada pocos segundos y se recupera solo cuando la base vuelve.

### Archivos de infraestructura

| Archivo | Qué hace |
|---|---|
| `back/Dockerfile` | Compila con el Maven wrapper (caché de `~/.m2`) y corre el jar en un JRE 21 alpine, usuario no root, `HEALTHCHECK` a `/actuator/health`. Arranca con `java $JAVA_OPTS_BASE $JAVA_OPTS`. |
| `front/Dockerfile` | Compila la PWA con Node 24 (`VITE_BASE`, `VITE_API_URL`) y la sirve con nginx alpine. |
| `front/nginx.conf` | nginx interno: SPA con fallback a `index.html`, `/api/` al back (6 MB de cuerpo), caché larga en `/assets/`, sin caché en `index.html`, `sw.js`, `registerSW.js` y `manifest.webmanifest`, gzip y `/healthz`. |
| `docker-compose.yml` | El de la EC2/Jenkins: `back` y `front`, volumen `uploads`, healthchecks, límites de memoria, redes externas `proxy` y `db`, sin `ports:` y sin MySQL. |
| `docker-compose.local.yml` | Override **solo para la laptop**: agrega un MySQL 8.4 con alias `mysql-compartido` en la red `db` (sección 9). |
| `.env.example` | Todas las variables que necesita el compose (plantilla del `.env` de cada ambiente). |
| `Jenkinsfile` | Pipeline declarativo: pruebas, lint, build y despliegue según la rama. |

### Memoria por ambiente

| Servicio | Límite (`mem_limit`) | Ajustes |
|---|---|---|
| back | 480 MB | `JAVA_OPTS=-Xmx256m -XX:+UseSerialGC` (del `.env`) + `JAVA_OPTS_BASE` fijo en la imagen: `-Xss512k -XX:MaxMetaspaceSize=128m -XX:ReservedCodeCacheSize=48m -XX:MaxDirectMemorySize=32m -XX:+ExitOnOutOfMemoryError` |
| front | 64 MB | nginx estático |

MySQL ya no cuenta por ambiente: es el compartido. Medido en local con `docker stats --no-stream`
y `jcmd`: back **~315 MB** recién arrancado y **~335 MB** después de unas cientos de peticiones
(heap comprometido ~125 MB de los 256 MB, metaspace ~108 MB, code cache ~26 MB, 32 hilos);
front ~13 MB. Es decir, **~300-350 MB por ambiente**, lo que pide la guía para que quepan los 6 backs.

El `mem_limit` del back (480 MB) es un tope, no memoria reservada: fuera del heap la JVM usa
~210 MB, así que si el heap llegara a sus 256 MB el proceso rondaría 470 MB. Con un tope de
384 MB el kernel lo mataría en ese caso; con 480 MB no.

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
4. **Deploy** (solo `test` y `prod`): primero verifica que existan las redes externas `proxy` y
   `db` (si falta alguna, falla con un mensaje claro; **no** las crea, son de `~/environment`) y
   avisa si `mysql-compartido` no aparece en `db`. Luego, con la credencial `nubarrio-env-<rama>`, ejecuta
   ```bash
   export PROYECTO=nubarrio-<rama>
   docker compose -p "$PROYECTO" --env-file "$ENV_FILE" build
   docker compose -p "$PROYECTO" --env-file "$ENV_FILE" up -d --remove-orphans
   ```
   (si el `up` falla porque el back no alcanzó `mysql-compartido`, lo reintenta hasta 3 veces),
   espera hasta 5 minutos a que los dos contenedores estén `healthy` (si se agota, imprime las
   líneas de `HikariPool`/`Access denied` del back), hace la prueba de humo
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

Las pruebas del back (`./mvnw test`) corren con el perfil `test` y H2 en memoria: **no** usan
`mysql-compartido` ni ningún MySQL.

> Si antes se desplegó la versión con MySQL propio, el primer deploy con este compose quita el
> contenedor `nubarrio-<rama>-mysql-1` (`--remove-orphans`), pero su volumen
> `nubarrio-<rama>_mysql-data` se queda. Si hay datos que conservar, respáldalos con `mysqldump`
> antes y cárgalos en `nubarrio_<rama>`; después se puede borrar **ese** volumen por su nombre.

## 3. Variables de entorno

Todas están en `.env.example`. Cada ambiente tiene su propio `.env` (contraseñas distintas en
test y prod), que **no** se sube al repo: vive en Jenkins como credencial Secret file.

| Variable | Obligatoria | Uso |
|---|---|---|
| `DB_HOST` | no (default `mysql-compartido`) | Host de MySQL. En la EC2 siempre `mysql-compartido`. |
| `DB_PORT` | no (default `3306`) | Puerto de MySQL. |
| `DB_NAME` | sí | `nubarrio_test` o `nubarrio_prod`. Debe empezar con `nubarrio_`; el back la crea si no existe. |
| `DB_USERNAME` | sí | `nubarrio` (lo crea Cris). Nunca `root`. El back también acepta el nombre viejo `DB_USER` (desarrollo sin Docker). |
| `DB_PASSWORD` | sí | La que da Cris por un medio privado; la misma en test y prod. |
| `JAVA_OPTS` | no (default `-Xmx256m -XX:+UseSerialGC`) | Heap y GC de la JVM del back. |
| `JWT_SECRET`, `JWT_EXPIRATION_MS` | `JWT_SECRET` sí | Firma y vigencia de los tokens. Secreto de 32 caracteres o más (`openssl rand -base64 48`). |
| `CORS_ALLOWED_ORIGINS` | no | `https://leocrisvi.duckdns.org,https://leocrisvi-test.duckdns.org`. |
| `SUPERADMIN_EMAIL`, `SUPERADMIN_PASSWORD`, `SUPERADMIN_NAME` | correo y contraseña sí | Superadmin que se crea al arrancar si no existe. |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | no | Web Push. Vacías = push desactivado. |
| `MYSQL_ROOT_PASSWORD` | solo en local | Root del MySQL del override `docker-compose.local.yml`. **No** va en los `.env` de Jenkins. |
| `PROYECTO` | — | **No va en el `.env`**: lo exporta el Jenkinsfile (`nubarrio-test` / `nubarrio-prod`). |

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
   `.env.example`), descripción "Nubarrio .env test". Con `DB_NAME=nubarrio_test`.
2. Kind **Secret file**, ID `nubarrio-env-prod`, archivo: el `.env` de prod, con
   `DB_NAME=nubarrio_prod` y `JWT_SECRET`, `SUPERADMIN_PASSWORD` y llaves VAPID distintos a los de test.

En los dos: `DB_HOST=mysql-compartido`, `DB_PORT=3306`, `DB_USERNAME=nubarrio`,
`DB_PASSWORD=<la que da Cris>` (la misma en ambos) y `JAVA_OPTS=-Xmx256m -XX:+UseSerialGC`.
Sin `MYSQL_ROOT_PASSWORD`.

**Antes del primer deploy, pídele a Cris** que dé de alta el usuario `nubarrio` en
`mysql-compartido` (en `~/environment/.env` de la instancia, `BD_USUARIO_NUBARRIO=<contraseña>`,
y luego `docker exec mysql-compartido /docker-entrypoint-initdb.d/01-usuarios.sh`) y que te pase
la contraseña por un medio privado. Con eso el usuario puede crear y usar `nubarrio_test` y
`nubarrio_prod`.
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

Formato de la guía (igual que GC-Confort). En `~/environment/nginx/default.conf`, dentro del
`server` 443 de **leocrisvi.duckdns.org** (prod):

```nginx
location /nubarrio/ {
    set $app nubarrio-prod-front;          # alias del front de prod en la red proxy
    rewrite ^/nubarrio/(.*)$ /$1 break;    # quita el prefijo
    proxy_pass http://$app:80;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 6m;               # imágenes de hasta 5 MB (el default de nginx es 1 MB)
}
```

Y dentro del `server` 443 de **leocrisvi-test.duckdns.org** (test), lo mismo cambiando el alias:

```nginx
location /nubarrio/ {
    set $app nubarrio-test-front;          # alias del front de test en la red proxy
    rewrite ^/nubarrio/(.*)$ /$1 break;
    proxy_pass http://$app:80;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 6m;
}
```

Opcional recomendado, en los dos `server`: que `/nubarrio` sin barra final no caiga en otra ruta.

```nginx
location = /nubarrio {
    return 301 /nubarrio/;
}
```

Notas:

- `client_max_body_size 6m` es necesario: sin él, el nginx compartido rechaza con 413 las
  imágenes de más de 1 MB antes de que lleguen al front.
- **Verificación para Cris:** con variable en `proxy_pass` (`set $app ...`), nginx resuelve el
  nombre en cada petición y para eso necesita una directiva `resolver` apuntando al DNS interno
  de Docker (`resolver 127.0.0.11 valid=10s;` en el bloque `http` o en cada `server`). La guía lo
  da por hecho porque GC-Confort ya usa este formato; si faltara, nginx responde 502 con
  `no resolver defined to resolve ...` en su log.
- Las cabeceras `Cache-Control` las pone el nginx interno del front y el compartido las deja
  pasar; no hace falta configurarlas aquí.
- **Service worker:** el `sw.js` se sirve desde `/nubarrio/sw.js` y se registra con scope
  `/nubarrio/`, que es su propia carpeta, así que **no** hace falta `Service-Worker-Allowed`.
- Aplicar (guía, sección 4.6):
  ```bash
  cd ~/environment
  cp nginx/default.conf nginx/default.conf.bak-$(date +%F)
  docker compose exec nginx nginx -t        # si falla, NO recargar
  docker compose exec nginx nginx -s reload
  ```
  La copia versionada vive en el repo de GC-Confort (`infra/proxy/`): pásale el cambio a Cris.

## 6. Verificación en la instancia

```bash
# Puertos abiertos hacia fuera: solo 22, 80, 443, 8080 y 3306 (el 3306 es el de mysql-compartido)
sudo ss -tlnp

# Estado de los contenedores de cada ambiente
docker compose ls --filter name=nubarrio
docker ps --filter "name=nubarrio-" --format 'table {{.Names}}\t{{.Status}}'

# Memoria
docker stats --no-stream $(docker ps -q --filter "name=nubarrio-")

# Que el front esté en la red proxy y el back en la red db
docker network inspect proxy --format '{{range .Containers}}{{.Name}} {{end}}'
docker network inspect db --format '{{range .Containers}}{{.Name}} {{end}}'   # debe salir nubarrio-<rama>-back-1

# Conexión del back a mysql-compartido (debe decir "HikariPool-1 - Start completed" y "Started")
docker logs nubarrio-test-back-1 2>&1 | grep -iE "HikariPool|Started|Access denied"

# Desde fuera
curl -I https://leocrisvi.duckdns.org/nubarrio/
curl https://leocrisvi.duckdns.org/nubarrio/api/public/categories
curl -I https://leocrisvi-test.duckdns.org/nubarrio/
```

Ver logs de un ambiente (sin bajar nada):

```bash
docker logs --tail 100 nubarrio-prod-back-1
```

### Errores comunes de conexión a la base

| Error en el log del back | Causa probable |
|---|---|
| `UnknownHostException: mysql-compartido` | El back no está en la red `db` (o la red no existe). |
| `Access denied for user 'nubarrio'` | Contraseña equivocada en la credencial de Jenkins. |
| `Access denied ... to database 'x'` | `DB_NAME` no empieza con `nubarrio_`. |
| `Access denied for user 'root'` | Quedó `DB_USERNAME=root`; root no entra desde fuera. |
| `Communications link failure` | MySQL reiniciando: espera unos segundos, el back reintenta. |

## 7. Convivencia en la instancia

- No tocar nada que empiece con `gc-`.
- **No reiniciar, recrear ni borrar `mysql-compartido` ni su volumen**, ni usar
  `docker compose down -v` en `~/environment`: se caen los 3 proyectos. Si hace falta, con Cris.
- No tocar las bases `gc_*` ni las de otros proyectos (el usuario `nubarrio` tampoco puede).
- Sin `ports:` en el compose y sin abrir puertos en el security group. Puertos hacia fuera:
  solo 22, 80, 443, 8080 y 3306.
- Limpieza solo con filtro propio: `docker image prune -f --filter label=com.nubarrio.project=nubarrio`.
- Para borrar un ambiente (sus contenedores y el volumen `uploads`; la base vive en
  `mysql-compartido` y **no** se borra): `docker compose -p nubarrio-test --env-file <env> down -v`
  (siempre con `-p`).
- Los volúmenes de caché de CI son `nubarrio-m2` y `nubarrio-npm`.

### Respaldo de la base

En la instancia (la contraseña es la del usuario `nubarrio`):

```bash
docker exec -e MYSQL_PWD='<contraseña de nubarrio>' mysql-compartido \
  mysqldump -unubarrio --single-transaction --no-tablespaces nubarrio_prod > nubarrio_prod.sql
```

Para restaurar: `docker exec -i -e MYSQL_PWD='<contraseña>' mysql-compartido mysql -unubarrio nubarrio_prod < nubarrio_prod.sql`.

## 8. Checklist de la rúbrica

- [ ] Ramas `main` (congelada), `develop`, `test` y `prod` protegidas (sección 4.4).
- [x] `back/Dockerfile`, `front/Dockerfile`, `docker-compose.yml` sin `ports`, sin MySQL propio,
      con las redes `proxy` (front) y `db` (back), `Jenkinsfile` y `.env.example` en el repo (cláusula 3).
- [ ] Usuario `nubarrio` creado por Cris en `mysql-compartido` y `DB_*` en las credenciales.
- [ ] Front compilado con la base `/nubarrio/` y API relativa `/nubarrio/api`.
- [ ] Credenciales `nubarrio-env-test` y `nubarrio-env-prod` en Jenkins (y token de GitHub si es privado).
- [ ] Jobs `nubarrio-test` y `nubarrio-prod` con el trigger del webhook; webhook con ping 200.
- [ ] Bloques `location` en los dos `server` 443 del proxy, con `nginx -t` correcto.
- [ ] https://leocrisvi-test.duckdns.org/nubarrio/ y https://leocrisvi.duckdns.org/nubarrio/ cargan,
      con login, API e imágenes funcionando.
- [ ] El back aparece en `docker network inspect db` y su log dice `Started`.
- [ ] `sudo ss -tlnp`: solo 22, 80, 443, 8080 y 3306 hacia fuera.
- [ ] PWA instalable y con aviso de modo sin conexión (cláusula 6).

## 9. Uso local en la laptop

En la laptop no existe `mysql-compartido`, así que se agrega uno con el override
`docker-compose.local.yml`: un MySQL 8.4 en la red `db` con el alias `mysql-compartido` y su
propio volumen. Crea el usuario `DB_USERNAME` con los **mismos permisos que en la EC2** (todo
sobre `nubarrio\_%`, nada global) y deja que el back cree `DB_NAME`, igual que allá.

1. Copia `.env.example` a `.env` y llénalo. Para local: `DB_NAME=nubarrio_test`,
   `DB_USERNAME=nubarrio`, cualquier `DB_PASSWORD`, y descomenta `MYSQL_ROOT_PASSWORD`.
2. Crea las redes externas (una sola vez por equipo; en la EC2 ya existen):
   ```bash
   docker network create db
   docker network create proxy
   ```
3. Levanta (en PowerShell usa `$env:PROYECTO="nubarrio-local"` antes del comando):
   ```bash
   export PROYECTO=nubarrio-local
   docker compose -f docker-compose.yml -f docker-compose.local.yml -p nubarrio-local --env-file .env up -d --build
   ```
   En local el back sí espera a que el MySQL esté sano (`depends_on` del override).
4. Como tampoco hay puertos en local, se prueba desde dentro del front:
   ```bash
   docker compose -f docker-compose.yml -f docker-compose.local.yml -p nubarrio-local --env-file .env \
     exec -T front wget -qO- http://127.0.0.1/api/public/categories
   ```
5. Bajar: `docker compose -f docker-compose.yml -f docker-compose.local.yml -p nubarrio-local --env-file .env down`
   (agrega `-v` para borrar también la base local y las imágenes subidas de **este** proyecto).

El script que crea el usuario solo corre la primera vez (volumen vacío). Si cambias
`DB_USERNAME` o `DB_PASSWORD`, baja con `-v` para recrear la base local.
