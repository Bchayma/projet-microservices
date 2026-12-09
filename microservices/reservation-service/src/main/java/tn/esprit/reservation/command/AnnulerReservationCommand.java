package tn.esprit.reservation.command;

import org.axonframework.modelling.command.TargetAggregateIdentifier;

public record AnnulerReservationCommand(@TargetAggregateIdentifier String id, long cin) {
}
