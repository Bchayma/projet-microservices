package tn.esprit.reservation.etudiant;

import java.time.LocalDate;

/** La date de naissance est recue au format ISO (yyyy-MM-dd). */
public record EtudiantDTO(long idEtudiant,
                          String nomEtudiant,
                          String prenomEtudiant,
                          long cinEtudiant,
                          LocalDate dateNaissance) {

    public Etudiant toEntity() {
        return Etudiant.builder()
                .idEtudiant(idEtudiant)
                .nomEtudiant(nomEtudiant)
                .prenomEtudiant(prenomEtudiant)
                .cinEtudiant(cinEtudiant)
                .dateNaissance(dateNaissance)
                .build();
    }
}
