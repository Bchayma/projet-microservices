# syntax=docker/dockerfile:1
# Une seule image paramétrée pour les 6 modules : docker build --build-arg MODULE=foyer-service .
# L'étape "build" ne dépend pas de MODULE : BuildKit la construit une seule fois pour tous.

FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /build
COPY . .
RUN --mount=type=cache,target=/root/.m2 mvn -q -B clean package -DskipTests

FROM eclipse-temurin:17-jre
ARG MODULE
WORKDIR /app
COPY --from=build /build/${MODULE}/target/${MODULE}-1.0.0.jar app.jar
ENV JAVA_OPTS="-Xmx384m"
# curl est inclus dans l'image de base (utilisé par les healthchecks du compose)
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
