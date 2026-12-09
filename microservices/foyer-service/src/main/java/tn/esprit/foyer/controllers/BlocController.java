package tn.esprit.foyer.controllers;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.web.bind.annotation.*;
import tn.esprit.foyer.dto.BlocDTO;
import tn.esprit.foyer.entities.Bloc;
import tn.esprit.foyer.repositories.BlocRepository;
import tn.esprit.foyer.services.IBlocService;

import java.util.List;

@RestController
@AllArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE)
@RequestMapping("api/blocs")
@Tag(name = "Gestion des Blocs", description = "les apis pour gerer tous les blocs")
public class BlocController {
    IBlocService blocService;
    BlocRepository blocRepository;

    @Operation(description = "methode pour ajouter des blocs", summary = "ajouter un bloc")
    @PostMapping("add")
    public Bloc addingBloc(@RequestBody BlocDTO blocDTO) {
        return blocService.addBloc(blocDTO.toEntity());
    }

    @GetMapping("getAll")
    public List<Bloc> gettingAllBloc() {
        return blocService.getAllBlocs();
    }

    @GetMapping("get")
    public Bloc gettingBloc(@RequestParam("idBloc") long idBloc) {
        return blocService.getBlocById(idBloc);
    }

    @DeleteMapping("delete/{idBloc}")
    public void deletingBloc(@PathVariable("idBloc") long idBloc) {
        blocService.deleteBloc(idBloc);
    }

    @PutMapping("update")
    public Bloc updatingBloc(@RequestBody BlocDTO blocDTO) {
        return blocService.updateBloc(blocDTO.toEntity());
    }

    /** Utilise par chambre-service (Feign) pour get-par-nom-universite. */
    @GetMapping("ids-par-universite")
    public List<Long> idsParUniversite(@RequestParam("nom") String nom) {
        return blocRepository.findByFoyerUniversiteNomUniversite(nom).stream().map(Bloc::getIdBloc).toList();
    }
}
