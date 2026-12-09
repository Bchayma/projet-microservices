package tn.esprit.reservation.event;

public record EtudiantAffecteEvent(String id, long idChambre, int annee, int capacite, long cin) {
}
