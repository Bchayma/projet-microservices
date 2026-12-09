package tn.esprit.reservation.etudiant;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("api/etudiants")
public class EtudiantController {
    private final IEtudiantService etudiantService;

    @PostMapping("add")
    public Etudiant addEtudiant(@RequestBody EtudiantDTO etudiantDTO) {
        return etudiantService.addEtudiant(etudiantDTO.toEntity());
    }

    @GetMapping("getAll")
    public List<Etudiant> gettingAllEtudiant() {
        return etudiantService.getAllEtudiants();
    }

    @GetMapping("get")
    public Etudiant gettingEtudiant(@RequestParam("idEtudiant") long idEtudiant) {
        return etudiantService.getEtudiantById(idEtudiant);
    }

    @DeleteMapping("delete/{idEtudiant}")
    public void deletingEtudiant(@PathVariable("idEtudiant") long idEtudiant) {
        etudiantService.deleteEtudiant(idEtudiant);
    }

    @PutMapping("update")
    public Etudiant updatingEtudiant(@RequestBody EtudiantDTO etudiantDTO) {
        return etudiantService.updateEtudiant(etudiantDTO.toEntity());
    }
}
