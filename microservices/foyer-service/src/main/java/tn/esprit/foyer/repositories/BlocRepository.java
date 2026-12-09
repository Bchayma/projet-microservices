package tn.esprit.foyer.repositories;

import org.springframework.data.repository.CrudRepository;
import tn.esprit.foyer.entities.Bloc;

import java.util.List;

public interface BlocRepository extends CrudRepository<Bloc, Long> {
    List<Bloc> findByFoyerUniversiteIdUniversite(long idUniversite);

    List<Bloc> findByFoyerUniversiteNomUniversite(String nom);
}
