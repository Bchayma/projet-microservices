package tn.esprit.foyer.dto;

import tn.esprit.foyer.entities.Bloc;

public record BlocDTO(long idBloc, String nomBloc, long capaciteBloc, FoyerDTO foyer) {

    public Bloc toEntity() {
        return Bloc.builder()
                .idBloc(idBloc)
                .nomBloc(nomBloc)
                .capaciteBloc(capaciteBloc)
                .foyer(foyer == null ? null : foyer.toEntity())
                .build();
    }
}
