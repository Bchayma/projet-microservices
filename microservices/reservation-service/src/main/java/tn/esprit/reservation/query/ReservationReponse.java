package tn.esprit.reservation.query;

import java.util.ArrayList;
import java.util.List;

public record ReservationReponse(String id, long idChambre, int annee, int capacite,
                                 List<Long> cins, boolean estValide) {

    public static ReservationReponse de(ReservationView v) {
        return new ReservationReponse(v.getId(), v.getIdChambre(), v.getAnnee(), v.getCapacite(),
                new ArrayList<>(v.getCins()), v.isEstValide());
    }
}
