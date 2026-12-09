package tn.esprit.chambre.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

@FeignClient(name = "foyer-service")
public interface FoyerClient {

    @GetMapping("/api/blocs/ids-par-universite")
    List<Long> idsBlocs(@RequestParam("nom") String nom);
}
