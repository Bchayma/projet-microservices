package tn.esprit.chambre.dto;

import tn.esprit.chambre.entities.Chambre;
import tn.esprit.chambre.entities.TypeChambre;

public record ChambreDTO(long idChambre, long numeroChambre, TypeChambre typeChambre, long idBloc) {

    public Chambre toEntity() {
        return Chambre.builder()
                .idChambre(idChambre)
                .numeroChambre(numeroChambre)
                .typeChambre(typeChambre)
                .idBloc(idBloc > 0 ? idBloc : null)
                .build();
    }
}
