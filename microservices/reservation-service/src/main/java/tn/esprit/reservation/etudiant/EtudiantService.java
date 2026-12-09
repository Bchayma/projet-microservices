package tn.esprit.reservation.etudiant;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class EtudiantService implements IEtudiantService {
    private final EtudiantRepository etudiantRepository;

    @Override
    public Etudiant addEtudiant(Etudiant etudiant) {
        log.info("Ajout d'un nouvel etudiant");
        Etudiant saved = etudiantRepository.save(etudiant);
        log.debug("Etudiant ajoute avec l'id {}", saved.getIdEtudiant());
        return saved;
    }

    @Override
    public List<Etudiant> getAllEtudiants() {
        return (List<Etudiant>) etudiantRepository.findAll();
    }

    @Override
    public Etudiant getEtudiantById(long idEtudiant) {
        return etudiantRepository.findById(idEtudiant).orElseThrow(() -> {
            log.error("Etudiant introuvable avec l'id {}", idEtudiant);
            return new ResponseStatusException(HttpStatus.NOT_FOUND, "Etudiant introuvable avec l'id " + idEtudiant);
        });
    }

    @Override
    public void deleteEtudiant(long idEtudiant) {
        if (!etudiantRepository.existsById(idEtudiant)) {
            log.warn("Suppression demandee pour un etudiant inexistant, id {}", idEtudiant);
        }
        etudiantRepository.deleteById(idEtudiant);
    }

    @Override
    public Etudiant updateEtudiant(Etudiant etudiant) {
        log.info("Mise a jour de l'etudiant avec l'id {}", etudiant.getIdEtudiant());
        return etudiantRepository.save(etudiant);
    }
}
