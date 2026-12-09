package tn.esprit.reservation.command;

import org.axonframework.modelling.command.TargetAggregateIdentifier;

public record ReserverChambreCommand(@TargetAggregateIdentifier String id,
                                     long idChambre, int annee, int capacite, long cin) {
}
