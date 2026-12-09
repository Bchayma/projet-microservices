# Foyer — microservices Spring Cloud

| Module | Port | Rôle |
|---|---|---|
| config-server | 8888 | Configuration centralisée (`config-repo/`) |
| eureka-server | 8761 | Découverte de services |
| api-gateway | 8080 | Point d'entrée unique, CORS, Swagger agrégé, filtre `X-API-KEY` |
| foyer-service | 8081 | Universite, Foyer, Bloc — `foyer_db` (3307) |
| chambre-service | 8082 | Chambre, TypeChambre — `chambre_db` (3308) — appelle foyer-service |
| reservation-service | 8083 | Reservation (CQRS Axon), Etudiant — `reservation_db` (3309) — appelle chambre-service (Feign + Resilience4j) |

Infra Docker : MySQL ×3, Axon Server (8024/8124), Zipkin (9411), Prometheus (9090), Grafana (3000, datasource + dashboard « Foyer microservices » provisionnés).

## Démarrage

```bash
docker compose up -d
mvn clean package -DskipTests
# un terminal par module, DANS le dossier du module (config-server lit ../config-repo)
cd config-server && mvn spring-boot:run      # puis eureka-server, foyer-service,
                                             # chambre-service, reservation-service, api-gateway
```

## Points notables (écarts au guide)

- **Guava** : reservation-service force `guava:32.1.3-jre`. Eureka tire guava 19, qui fait planter le client gRPC d'Axon au démarrage (`NoSuchMethodError Preconditions.checkArgument`).
- **`getAll`** : le `@QueryHandler` renvoie `ReservationsListe` (record enveloppe). Avec le serializer Jackson, une `List<ReservationReponse>` revenait d'Axon Server en `LinkedHashMap` et la requête échouait.
- **Latence** (test 2) : on observe ~10 s au lieu de ~16 s. Le circuit passe OPEN avant le 3e essai.

## Tests rapides

```bash
G=http://localhost:8080
curl -X POST "$G/api/reservations/commandes?idChambre=1&cinEtudiant=11111111"
curl "$G/api/reservations/get?idReservation=1-2026"
for i in 1 2 3 4 5 6; do curl -s $G/api/chambres/instance; echo; done     # avec 2 instances
curl -X POST "http://localhost:8082/api/chambres/chaos?mode=corrompu"     # none | latence | corrompu
curl http://localhost:8083/actuator/circuitbreakerevents
```
