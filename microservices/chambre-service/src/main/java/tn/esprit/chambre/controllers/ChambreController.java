package tn.esprit.chambre.controllers;

import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import tn.esprit.chambre.dto.ChambreDTO;
import tn.esprit.chambre.entities.Chambre;
import tn.esprit.chambre.entities.TypeChambre;
import tn.esprit.chambre.services.IChambreService;

import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/chambres")
public class ChambreController {
    private final IChambreService chambreService;

    @Value("${server.port}")
    private String port;

    /** Mode de panne, uniquement pour le TP de resilience : none | latence | corrompu. */
    private volatile String chaos = "none";

    @PostMapping("add")
    public Chambre addingChambre(@RequestBody ChambreDTO chambreDTO) {
        return chambreService.addChambre(chambreDTO.toEntity());
    }

    @GetMapping("getAll")
    public List<Chambre> gettingAllChambre() {
        return chambreService.getAllChambres();
    }

    /** Appele par reservation-service (Feign). 404 si la chambre est absente. */
    @GetMapping("get")
    public Object get(@RequestParam("idChambre") long id) throws InterruptedException {
        if (chaos.equals("latence")) Thread.sleep(7000);
        if (chaos.equals("corrompu")) return Map.of("idChambre", -1, "typeChambre", "???");
        return chambreService.getChambreById(id);
    }

    @DeleteMapping("delete/{idChambre}")
    public void deletingChambre(@PathVariable("idChambre") long idChambre) {
        chambreService.deleteChambre(idChambre);
    }

    @PutMapping("update")
    public Chambre updatingChambre(@RequestBody ChambreDTO chambreDTO) {
        return chambreService.updateChambre(chambreDTO.toEntity());
    }

    @GetMapping("get-par-nom-universite")
    public List<Chambre> getChambresParNomUniversite(@RequestParam("nomUniversite") String nomUniversite) {
        return chambreService.getChambresParNomUniversite(nomUniversite);
    }

    @GetMapping("get-par-bloc-type-keyword")
    public List<Chambre> getChambresParBlocEtType(@RequestParam("idBloc") long idBloc,
                                                 @RequestParam("typeC") TypeChambre typeC) {
        return chambreService.getChambresParBlocEtType(idBloc, typeC);
    }

    @GetMapping("chambres-par-bloc")
    public List<Chambre> chambresParBloc(@RequestParam("idBloc") long idBloc) {
        return chambreService.getChambresParBloc(idBloc);
    }

    /** Test d'equilibrage de charge : le port (Maven) ou l'hote (conteneurs) alterne via la Gateway. */
    @GetMapping("instance")
    public String instance() {
        return "chambre-service sur " + System.getenv().getOrDefault("HOSTNAME", "localhost") + ", port " + port;
    }

    @PostMapping("chaos")
    public String chaos(@RequestParam("mode") String mode) {
        chaos = mode;
        return mode;
    }
}
