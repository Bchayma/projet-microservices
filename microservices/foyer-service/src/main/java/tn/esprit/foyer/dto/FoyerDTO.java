package tn.esprit.foyer.dto;

import tn.esprit.foyer.entities.Foyer;

public record FoyerDTO(long idFoyer, String nomFoyer, long capaciteFoyer) {

    public Foyer toEntity() {
        return Foyer.builder()
                .idFoyer(idFoyer)
                .nomFoyer(nomFoyer)
                .capaciteFoyer(capaciteFoyer)
                .build();
    }
}
