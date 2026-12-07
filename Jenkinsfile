// Pipeline de Nubarrio.
//
//   develop -> pruebas del back + lint y build del front (no despliega)
//   test    -> lo anterior + despliegue en https://leocrisvi-test.duckdns.org/nubarrio/
//   prod    -> lo anterior + despliegue en https://leocrisvi.duckdns.org/nubarrio/
//
// Las pruebas y el build corren dentro de contenedores efímeros (no hace falta JDK ni Node
// en el host). El .env de cada ambiente sale de una credencial Secret file de Jenkins:
// nubarrio-env-test y nubarrio-env-prod.

pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        timeout(time: 40, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '15'))
        skipDefaultCheckout(true)
    }

    environment {
        // Imágenes de las herramientas y volúmenes de caché (nombres propios del proyecto).
        IMG_MAVEN = 'maven:3.9-eclipse-temurin-21'
        IMG_NODE = 'node:24-alpine'
        VOL_M2 = 'nubarrio-m2'
        VOL_NPM = 'nubarrio-npm'
        ETIQUETA = 'com.nubarrio.project=nubarrio'
    }

    stages {
        stage('Checkout') {
            steps {
                script {
                    def scmVars = checkout scm
                    def rama = (scmVars?.GIT_BRANCH ?: env.GIT_BRANCH ?: env.BRANCH_NAME ?: '')
                            .replaceFirst(/^refs\/remotes\//, '')
                            .replaceFirst(/^origin\//, '')
                    if (!(rama in ['develop', 'test', 'prod'])) {
                        error("Rama '${rama}' no permitida: este pipeline solo corre en develop, test o prod.")
                    }
                    env.RAMA = rama
                    env.PROYECTO = "nubarrio-${rama}"
                    env.DESPLEGAR = (rama in ['test', 'prod']) ? 'true' : 'false'
                    currentBuild.displayName = "#${env.BUILD_NUMBER} ${rama}"
                    echo "Rama: ${env.RAMA} | proyecto compose: ${env.PROYECTO} | despliega: ${env.DESPLEGAR}"
                }
            }
        }

        stage('Test back') {
            steps {
                // Las pruebas usan H2 en memoria (perfil "test"): no tocan mysql-compartido.
                // Maven dentro de un contenedor con la caché ~/.m2 en un volumen nombrado.
                // Corre como root dentro del contenedor y al final devuelve la propiedad de
                // los archivos generados al usuario de Jenkins para que pueda limpiar el workspace.
                sh '''
                    docker run --rm \
                        -v "$WORKSPACE/back":/ws -w /ws \
                        -v "$VOL_M2":/root/.m2 \
                        -e JAVA_TOOL_OPTIONS="-Xmx512m" \
                        -e HOST_UID="$(id -u)" -e HOST_GID="$(id -g)" \
                        "$IMG_MAVEN" \
                        sh -c 'sh ./mvnw -B -ntp test; rc=$?; chown -R "$HOST_UID:$HOST_GID" /ws; exit $rc'
                '''
            }
        }

        stage('Lint y build front') {
            steps {
                sh '''
                    docker run --rm \
                        -v "$WORKSPACE/front":/app -w /app \
                        -v "$VOL_NPM":/root/.npm \
                        -e VITE_BASE=/nubarrio/ \
                        -e VITE_API_URL=/nubarrio/api \
                        -e HOST_UID="$(id -u)" -e HOST_GID="$(id -g)" \
                        "$IMG_NODE" \
                        sh -c 'npm ci --no-audit --no-fund && npm run lint && npm run build; rc=$?; chown -R "$HOST_UID:$HOST_GID" /app; exit $rc'
                '''
            }
        }

        stage('Deploy') {
            when {
                expression { env.DESPLEGAR == 'true' }
            }
            steps {
                withCredentials([file(credentialsId: "nubarrio-env-${env.RAMA}", variable: 'ENV_FILE')]) {
                    sh '''#!/bin/bash
                        set -euo pipefail
                        export PROYECTO
                        dc() { docker compose -p "$PROYECTO" --env-file "$ENV_FILE" "$@"; }

                        echo "== Redes externas (las crea Cris en la EC2; aquí solo se verifican) =="
                        for red in proxy db; do
                            if ! docker network inspect "$red" >/dev/null 2>&1; then
                                echo "Falta la red Docker externa '$red' en la instancia."
                                echo "No se crea desde el pipeline: pídele a Cris que revise ~/environment (nginx en 'proxy', mysql-compartido en 'db')."
                                exit 1
                            fi
                            echo "  red $red OK"
                        done
                        if ! docker network inspect db --format '{{range .Containers}}{{.Name}} {{end}}' | grep -qw mysql-compartido; then
                            echo "  AVISO: mysql-compartido no aparece en la red db; el back reintentará hasta que esté."
                        fi

                        echo "== Construyendo y levantando $PROYECTO =="
                        dc config --quiet
                        dc build
                        # El front espera a que el back esté sano. Si mysql-compartido no responde,
                        # el back reintenta 60 s, sale y "up" falla; se reintenta unas veces antes
                        # de rendirse (no se reinicia ni se toca mysql-compartido).
                        intento=1
                        until dc up -d --remove-orphans; do
                            if [ "$intento" -ge 3 ]; then
                                dc ps
                                echo "== Conexión del back a mysql-compartido =="
                                dc logs back 2>&1 | grep -iE "HikariPool|Started|Access denied|UnknownHost|Communications link" | tail -n 20 || true
                                echo "El back no quedó sano tras $intento intentos (revisa la tabla de errores en docs/DESPLIEGUE.md)"
                                exit 1
                            fi
                            echo "El back aún no está sano; reintento $((intento + 1))/3 en 20 s..."
                            intento=$((intento + 1))
                            sleep 20
                        done

                        echo "== Esperando a que los servicios estén sanos (máx. 5 min) =="
                        limite=$((SECONDS + 300))
                        while true; do
                            pendientes=0
                            for id in $(dc ps -q); do
                                estado=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$id")
                                nombre=$(docker inspect -f '{{.Name}}' "$id")
                                # Si el back no alcanza mysql-compartido, sale y Docker lo reinicia
                                # (restart: unless-stopped): eso es espera, no fallo, hasta el límite.
                                if [ "$(docker inspect -f '{{.State.Status}}' "$id")" = "restarting" ]; then
                                    estado="reiniciando"
                                fi
                                echo "  $nombre: $estado"
                                if [ "$estado" = "unhealthy" ] || [ "$estado" = "exited" ]; then
                                    dc logs --tail 120
                                    echo "El contenedor $nombre quedó en estado $estado"
                                    exit 1
                                fi
                                if [ "$estado" != "healthy" ] && [ "$estado" != "running" ]; then
                                    pendientes=$((pendientes + 1))
                                fi
                            done
                            [ "$pendientes" -eq 0 ] && [ -n "$(dc ps -q)" ] && break
                            if [ "$SECONDS" -ge "$limite" ]; then
                                dc ps
                                dc logs --tail 120
                                echo "== Conexión del back a mysql-compartido =="
                                dc logs back 2>&1 | grep -iE "HikariPool|Started|Access denied|UnknownHost|Communications link" | tail -n 20 || true
                                echo "Tiempo agotado esperando servicios sanos"
                                exit 1
                            fi
                            sleep 10
                        done

                        echo "== Prueba de humo (desde dentro del front; no hay puertos en el host) =="
                        html=$(dc exec -T front wget -qO- http://127.0.0.1/)
                        grep -q '<div id="root">' <<< "$html" || { echo "index.html inesperado"; exit 1; }
                        echo "  index.html OK"
                        api=$(dc exec -T front wget -qO- http://127.0.0.1/api/public/categories)
                        echo "  /api/public/categories OK: ${api:0:200}"

                        echo "== Limpieza: solo imágenes huérfanas propias de Nubarrio =="
                        docker image prune -f --filter "label=$ETIQUETA"
                        dc ps
                    '''
                }
            }
        }
    }

    post {
        success {
            echo "Pipeline OK en ${env.RAMA ?: 'rama desconocida'}"
        }
        failure {
            echo "Pipeline FALLÓ en ${env.RAMA ?: 'rama desconocida'}; revisa la etapa marcada en rojo."
        }
    }
}
