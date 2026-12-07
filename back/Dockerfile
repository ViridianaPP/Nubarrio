# syntax=docker/dockerfile:1

# ---------- Etapa 1: compilación con el Maven wrapper ----------
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /src

# Primero el wrapper y el pom: mientras no cambien, la capa de dependencias se reutiliza.
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
# La caché de ~/.m2 (dependencias y la distribución de Maven del wrapper) sobrevive entre builds.
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q dependency:go-offline

# Después el código. Las pruebas las corre Jenkins aparte, aquí se omiten.
COPY src/ src/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q -DskipTests package \
    && cp target/*.jar /src/app.jar

# ---------- Etapa 2: ejecución con solo el JRE ----------
FROM eclipse-temurin:21-jre-alpine

LABEL com.nubarrio.project="nubarrio" \
      com.nubarrio.component="back" \
      org.opencontainers.image.title="nubarrio-back" \
      org.opencontainers.image.description="API de Nubarrio (Spring Boot)"

# Usuario sin privilegios y carpeta de imágenes subidas (se monta como volumen).
RUN addgroup -S nubarrio && adduser -S -G nubarrio -h /app nubarrio \
    && mkdir -p /app/uploads && chown -R nubarrio:nubarrio /app

WORKDIR /app
COPY --from=build --chown=nubarrio:nubarrio /src/app.jar /app/app.jar

# Memoria acotada para que quepan los 6 backs de la instancia (guía, sección 5).
# - JAVA_OPTS: heap y GC; es lo que se ajusta desde el .env (valor de la guía).
# - JAVA_OPTS_BASE: topes de la memoria fuera del heap, fijos en la imagen. Van antes que
#   JAVA_OPTS, así que cualquier opción repetida en JAVA_OPTS gana.
# Medido: ~300-340 MB de RSS (heap ~125 MB + ~210 MB fuera del heap); con el heap lleno
# (256 MB) rondaría 470 MB, por eso el compose le pone mem_limit de 480 MB.
ENV UPLOAD_DIR=/app/uploads \
    JAVA_OPTS_BASE="-Xss512k -XX:MaxMetaspaceSize=128m -XX:ReservedCodeCacheSize=48m -XX:MaxDirectMemorySize=32m -XX:+ExitOnOutOfMemoryError -Djava.security.egd=file:/dev/./urandom" \
    JAVA_OPTS="-Xmx256m -XX:+UseSerialGC"

USER nubarrio
VOLUME ["/app/uploads"]
EXPOSE 8080

# wget viene en la imagen alpine (busybox). /actuator/health es público.
HEALTHCHECK --interval=15s --timeout=5s --start-period=120s --retries=5 \
    CMD wget -qO- http://127.0.0.1:8080/actuator/health | grep -q '"UP"' || exit 1

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS_BASE $JAVA_OPTS -jar /app/app.jar"]
