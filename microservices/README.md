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

## Démarrage — tout en conteneurs (par défaut)

```bash
docker compose up -d --build      # 1er lancement ~3-5 min (build Maven + Angular dans Docker)
docker compose ps                 # attendre "healthy" ; Eureka : http://localhost:8761
```

- Frontend : http://localhost:4200 (nginx relaie `/api/` vers `api-gateway`)
- Gateway : http://localhost:8080 — Swagger : http://localhost:8080/swagger-ui.html
- Une seule image paramétrée (`Dockerfile`, `--build-arg MODULE=...`) pour les 6 modules.
- `config-repo/` est monté dans config-server : modifier un fichier puis `docker compose restart <service>`.
- Les adresses (`CONFIG_SERVER_URL`, `EUREKA_URL`, `DB_HOST`, `DB_PORT`, `AXON_SERVERS`, `ZIPKIN_URL`) sont des variables d'environnement ; sans elles, `localhost` est utilisé (mode Maven).
- Après une modification du code : `docker compose up -d --build <service>`.
- Arrêt : `docker compose down` (ajouter `-v` pour effacer les bases et les événements Axon).

| Test | En conteneurs |
|---|---|
| 2 instances | `docker compose up -d --scale chambre-service=2` puis `/api/chambres/instance` (le hostname alterne) |
| Défaillance 1 | `docker compose stop chambre-service` |
| Défaillances 2-3 | `curl -X POST "localhost:8080/api/chambres/chaos?mode=latence"` (chambre-service n'a pas de port hôte) |
| Défaillance 4 | `clients.chambre.url: http://localhost:9999` dans `config-repo/reservation-service.yml`, puis `docker compose restart reservation-service` |
| Défaillance 5 | `docker compose stop mysql-chambre` |
| Clé d'API | `GATEWAY_API_KEY=secret docker compose up -d api-gateway` |

**Axon Server** : le nom du nœud est enregistré dans son volume au premier démarrage. Si un ancien volume a un autre nom (erreur `AXONIQ-0001`), mettez-le dans `.env` : `AXON_NODE_NAME=<ancien nom>`, ou repartez de zéro avec `docker compose rm -sfv axonserver`.

## Démarrage — mode Maven (développement / débogage)

```bash
docker compose up -d mysql-foyer mysql-chambre mysql-reservation axonserver zipkin grafana
PROMETHEUS_CONFIG=prometheus-local.yml docker compose up -d prometheus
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

- **Page « Tests » du frontend** : http://localhost:4200/tests. Dix scénarios visuels lancés depuis le navigateur via la Gateway : CQRS, règles métier, Feign, rate limiter, load balancing entre 2 instances et les 5 défaillances du cahier des charges. Le bouton principal lance les 6 scénarios automatiques ; les 4 autres (load balancing, défaillances 1, 4 et 5) affichent la commande à lancer dans un terminal (arrêter un conteneur, changer l'URL…), avec un bouton « Copier » et « C'est fait, continuer », puis attendent que le service revienne. La page affiche pour chaque étape les services traversés, le code attendu et le code reçu, et le détail requête/réponse. Les données sont créées à chaque lancement, donc relançable à volonté. Code : `frontend/src/app/pages/tests/scenarios.ts`.
- **Postman** : importer `Foyer-Microservices.postman_collection.json` (37 requêtes, dossiers 1→7 à lancer dans l'ordre ; les ids sont enregistrés automatiquement).
- **Scénario PowerShell** : `.\test-scenario.ps1` (chambre DOUBLE, 3 étudiants, réservations, annulation).
- **Tests unitaires de l'agrégat** : `cd reservation-service && mvn test` (`AggregateTestFixture`, sans Axon Server).

```bash
G=http://localhost:8080
curl -X POST "$G/api/reservations/commandes?idChambre=1&cinEtudiant=11111111"
curl "$G/api/reservations/get?idReservation=1-2026"
for i in 1 2 3 4 5 6; do curl -s $G/api/chambres/instance; echo; done     # avec 2 instances
curl -X POST "$G/api/chambres/chaos?mode=corrompu"     # none | latence | corrompu
curl http://localhost:8083/actuator/circuitbreakerevents
```

## Qualité de code : SonarQube + JaCoCo

- **JaCoCo** (pom parent) : `mvn test` produit `*/target/site/jacoco/jacoco.xml` (couverture lue par SonarQube). Les `*Application`, DTO et entités sont exclus de la couverture.
- **SonarQube local** (profil compose `qualite`, environ 2 Go de RAM, il n'est pas lancé par `docker compose up` seul) :

```bash
docker compose --profile qualite up -d sonarqube        # http://localhost:9000 : admin / admin, à changer à la 1re connexion
# My Account > Security > Generate Token, puis :
mvn clean test org.sonarsource.scanner.maven:sonar-maven-plugin:sonar \
  -Dsonar.host.url=http://localhost:9000 -Dsonar.token=<jeton> -Dsonar.qualitygate.wait=true
```

  Un seul projet `foyer-microservices`, avec un sous-projet par module. `sonar-maven-plugin` 5.x (fixé dans le pom) télécharge son propre JRE depuis le serveur : les versions récentes de SonarQube refusent un scanner sous Java 17.
- **Jenkins** (`Jenkinsfile` à la racine) : les étapes clean, package, tests, Sonar et Nexus portent maintenant sur `microservices/`. L'étape *MVN SONARQUBE + QUALITY GATE* attend le verdict du Quality Gate. Un Quality Gate en échec met le build en **UNSTABLE** (orange). Identifiant Jenkins requis : `sonar-token` (Secret text), serveur `http://sonar:9000`.

## Jira

Convention : **chaque commit cite son ticket** : `FOY-12 : ajout du rate limiter` (`FOY` = clé du projet Jira).

À la fin de chaque build, Jenkins (`notifierJira()` dans le `Jenkinsfile`) relève les clés `FOY-xx` des commits depuis le dernier build réussi. Il ajoute ensuite sur chaque ticket un commentaire avec le résultat (SUCCESS / UNSTABLE / FAILURE) et le lien du build.

Configuration, une seule fois :
1. Jira Cloud > avatar > *Manage account* > *Security* > **Create API token**.
2. Jenkins > *Manage Jenkins* > *Credentials* > *Add* : **Username with password**, ID `jira-credentials`, username = e-mail Atlassian, password = le jeton API.
3. Jenkins > *Manage Jenkins* > *System* > *Global properties* > *Environment variables* :
   `JIRA_SITE` = `https://<votre-site>.atlassian.net`, `JIRA_PROJECT` = `FOY` (la clé de votre projet).

Sans cette configuration, l'étape affiche « notification ignorée » et le build continue.
