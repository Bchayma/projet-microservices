package tn.esprit.reservation.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

/**
 * Quand clients.chambre.url est vide, Feign passe par Eureka + Spring Cloud LoadBalancer.
 */
@FeignClient(name = "chambre-service", url = "${clients.chambre.url:}")
public interface ChambreClient {

    @GetMapping("/api/chambres/get")
    ChambreDto getChambre(@RequestParam("idChambre") long id);
}
