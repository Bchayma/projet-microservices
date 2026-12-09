package tn.esprit.reservation.etudiant;

import org.springframework.data.repository.CrudRepository;

public interface EtudiantRepository extends CrudRepository<Etudiant, Long> {

    Etudiant findByCinEtudiant(long cinEtudiant);
}
