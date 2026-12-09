package tn.esprit.reservation.client;

import feign.FeignException;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.retry.annotation.Retry;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.Set;

/**
 * Appel protege vers chambre-service.
 * Le fallback est sur @Retry (couche externe par defaut) : sur @CircuitBreaker,
 * il masquerait l'erreur avant le reessai.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ChambreGateway {
    private static final Set<String> TYPES = Set.of("SIMPLE", "DOUBLE", "TRIPLE");

    private final ChambreClient client;

    @Retry(name = "chambreService", fallbackMethod = "fallback")
    @CircuitBreaker(name = "chambreService")
    public ChambreDto getChambre(long id) {
        ChambreDto c = client.getChambre(id);
        if (c == null || c.idChambre() == null || c.idChambre() != id || c.typeChambre() == null
                || !TYPES.contains(c.typeChambre())) {
            throw new ReponseInvalideException("Reponse invalide de chambre-service");
        }
        return c;
    }

    /** Ne jamais inventer de donnees : on refuse proprement. */
    public ChambreDto fallback(long id, Throwable t) {
        if (t instanceof FeignException.NotFound) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Chambre introuvable");
        }
        log.warn("chambre-service indisponible pour la chambre {} : {}", id, t.toString());
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                "chambre-service indisponible, reessayez plus tard");
    }
}
