package tn.esprit.chambre.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.chambre.entities.Chambre;
import tn.esprit.chambre.entities.TypeChambre;

import java.util.List;

public interface ChambreRepository extends JpaRepository<Chambre, Long> {
    List<Chambre> findByIdBloc(Long idBloc);

    List<Chambre> findByIdBlocAndTypeChambre(Long idBloc, TypeChambre type);

    List<Chambre> findByIdBlocIn(List<Long> ids);
}
