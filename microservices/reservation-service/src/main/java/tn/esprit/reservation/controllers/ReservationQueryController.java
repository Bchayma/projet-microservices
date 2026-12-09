package tn.esprit.reservation.controllers;

import io.github.resilience4j.ratelimiter.annotation.RateLimiter;
import lombok.RequiredArgsConstructor;
import org.axonframework.messaging.responsetypes.ResponseTypes;
import org.axonframework.queryhandling.QueryGateway;
import org.springframework.web.bind.annotation.*;
import tn.esprit.reservation.client.ChambreDto;
import tn.esprit.reservation.client.ChambreGateway;
import tn.esprit.reservation.query.ReservationReponse;
import tn.esprit.reservation.query.ReservationsListe;
import tn.esprit.reservation.query.TrouverParIdQuery;
import tn.esprit.reservation.query.TrouverToutesQuery;

import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/** Cote lecture (requetes) du CQRS. */
@RestController
@RequestMapping("/api/reservations")
@RequiredArgsConstructor
public class ReservationQueryController {
    private final QueryGateway queries;
    private final ChambreGateway chambres;

    @GetMapping("getAll")
    public CompletableFuture<List<ReservationReponse>> toutes() {
        return queries.query(new TrouverToutesQuery(), ResponseTypes.instanceOf(ReservationsListe.class))
                .thenApply(ReservationsListe::reservations);
    }

    @GetMapping("get")
    public CompletableFuture<ReservationReponse> une(@RequestParam("idReservation") String id) {
        return queries.query(new TrouverParIdQuery(id), ResponseTypes.instanceOf(ReservationReponse.class));
    }

    /** Verifie la chambre aupres de chambre-service (Feign + Retry + CircuitBreaker + RateLimiter). */
    @GetMapping("chambres/{id}/disponibilite")
    @RateLimiter(name = "apiReservation")
    public Map<String, Object> disponibilite(@PathVariable("id") long id) {
        ChambreDto c = chambres.getChambre(id);
        return Map.of("chambre", c);
    }
}
