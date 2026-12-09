package tn.esprit.reservation.command;

import org.axonframework.commandhandling.CommandHandler;
import org.axonframework.eventsourcing.EventSourcingHandler;
import org.axonframework.modelling.command.AggregateCreationPolicy;
import org.axonframework.modelling.command.AggregateIdentifier;
import org.axonframework.modelling.command.AggregateLifecycle;
import org.axonframework.modelling.command.CreationPolicy;
import org.axonframework.spring.stereotype.Aggregate;
import tn.esprit.reservation.event.EtudiantAffecteEvent;
import tn.esprit.reservation.event.EtudiantRetireEvent;

import java.util.HashSet;
import java.util.Set;

/**
 * Un agregat = une chambre pour une annee (id "12-2026") : il protege la capacite.
 */
@Aggregate
public class ReservationAggregate {

    @AggregateIdentifier
    private String id;

    private final Set<Long> cins = new HashSet<>();

    protected ReservationAggregate() {
    }

    @CommandHandler
    @CreationPolicy(AggregateCreationPolicy.CREATE_IF_MISSING)
    public String handle(ReserverChambreCommand c) {
        if (cins.contains(c.cin())) throw new IllegalStateException("Etudiant deja affecte");
        if (cins.size() >= c.capacite()) throw new IllegalStateException("Chambre complete");
        AggregateLifecycle.apply(new EtudiantAffecteEvent(c.id(), c.idChambre(), c.annee(), c.capacite(), c.cin()));
        return c.id();
    }

    @CommandHandler
    public void handle(AnnulerReservationCommand c) {
        if (!cins.contains(c.cin())) throw new IllegalStateException("Etudiant non affecte");
        AggregateLifecycle.apply(new EtudiantRetireEvent(c.id(), c.cin()));
    }

    @EventSourcingHandler
    public void on(EtudiantAffecteEvent e) {
        id = e.id();
        cins.add(e.cin());
    }

    @EventSourcingHandler
    public void on(EtudiantRetireEvent e) {
        cins.remove(e.cin());
    }
}
