package tn.esprit.reservation.query;

import jakarta.persistence.ElementCollection;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.HashSet;
import java.util.Set;

/** Modele de lecture (MySQL), rempli par ReservationProjection. */
@Entity
@Getter
@Setter
@NoArgsConstructor
public class ReservationView {
    @Id
    private String id;
    private long idChambre;
    private int annee;
    private int capacite;
    /** true = il reste une place. */
    private boolean estValide;

    @ElementCollection(fetch = FetchType.EAGER)
    private Set<Long> cins = new HashSet<>();
}
