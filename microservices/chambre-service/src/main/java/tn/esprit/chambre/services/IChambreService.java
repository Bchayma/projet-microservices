package tn.esprit.chambre.services;

import tn.esprit.chambre.entities.Chambre;
import tn.esprit.chambre.entities.TypeChambre;

import java.util.List;

public interface IChambreService {
    Chambre addChambre(Chambre chambre);

    List<Chambre> getAllChambres();

    Chambre getChambreById(long idChambre);

    void deleteChambre(long idChambre);

    Chambre updateChambre(Chambre chambre);

    List<Chambre> getChambresParNomUniversite(String nomUniversite);

    List<Chambre> getChambresParBlocEtType(long idBloc, TypeChambre typeC);

    List<Chambre> getChambresParBloc(long idBloc);
}
