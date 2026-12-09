package tn.esprit.reservation.query;

import java.util.List;

/**
 * Enveloppe typee : avec le serializer Jackson, une List renvoyee par un @QueryHandler
 * perd son type generique en traversant Axon Server (elements relus en LinkedHashMap).
 * Un champ type d'un record se deserialise correctement.
 */
public record ReservationsListe(List<ReservationReponse> reservations) {
}
