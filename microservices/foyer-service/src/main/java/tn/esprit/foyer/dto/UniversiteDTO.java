package tn.esprit.foyer.dto;

import tn.esprit.foyer.entities.Universite;

public record UniversiteDTO(long idUniversite, String nomUniversite, String adresse, FoyerDTO foyer) {

    public Universite toEntity() {
        return Universite.builder()
                .idUniversite(idUniversite)
                .nomUniversite(nomUniversite)
                .adresse(adresse)
                .foyer(foyer == null ? null : foyer.toEntity())
                .build();
    }
}
