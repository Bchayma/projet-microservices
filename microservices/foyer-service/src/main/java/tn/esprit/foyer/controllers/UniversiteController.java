package tn.esprit.foyer.controllers;

import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.*;
import tn.esprit.foyer.dto.UniversiteDTO;
import tn.esprit.foyer.entities.Universite;
import tn.esprit.foyer.services.IUniversiteService;

import java.util.List;

/**
 * La route garde l'orthographe historique "univeristes" (utilisee par le frontend
 * et la Gateway).
 */
@RestController
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
@RequestMapping("api/univeristes")
public class UniversiteController {
    IUniversiteService universiteService;

    @PostMapping("add")
    public Universite addingUniversite(@RequestBody UniversiteDTO universiteDTO) {
        return universiteService.addUniversite(universiteDTO.toEntity());
    }

    @GetMapping("getAll")
    public List<Universite> gettingAllUniversite() {
        return universiteService.getAllUniversites();
    }

    @GetMapping("get")
    public Universite gettingUniversite(@RequestParam("idUniversite") long idUniversite) {
        return universiteService.getUniversiteById(idUniversite);
    }

    @DeleteMapping("delete/{idUniversite}")
    public void deletingUniversite(@PathVariable("idUniversite") long idUniversite) {
        universiteService.deleteUniversite(idUniversite);
    }

    @PutMapping("update")
    public Universite updatingUniversite(@RequestBody UniversiteDTO universiteDTO) {
        return universiteService.updateUniversite(universiteDTO.toEntity());
    }

    @PutMapping("affecter-foyer-universite")
    public Universite affecterFoyerAUniversite(@RequestParam("idFoyer") long idFoyer,
                                               @RequestParam("nomUniversite") String nomUniversite) {
        return universiteService.affecterFoyerAUniversite(idFoyer, nomUniversite);
    }

    @PutMapping("desaffecter-foyer-universite")
    public Universite desaffecterFoyerAUniversite(@RequestParam("idUniversite") long idUniversite) {
        return universiteService.desaffecterFoyerAUniversite(idUniversite);
    }
}
