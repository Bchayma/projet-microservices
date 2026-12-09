package tn.esprit.foyer.repositories;

import org.springframework.data.repository.CrudRepository;
import tn.esprit.foyer.entities.Universite;

public interface UniversiteRepository extends CrudRepository<Universite, Long> {
    Universite findByNomUniversite(String nomUniversite);
}
