package tn.esprit.foyer.repositories;

import org.springframework.data.repository.CrudRepository;
import tn.esprit.foyer.entities.Foyer;

public interface FoyerRepository extends CrudRepository<Foyer, Long> {
}
