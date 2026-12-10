package tn.esprit.reservation.command;

import org.axonframework.test.aggregate.AggregateTestFixture;
import org.axonframework.test.aggregate.FixtureConfiguration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tn.esprit.reservation.event.EtudiantAffecteEvent;
import tn.esprit.reservation.event.EtudiantRetireEvent;

/** Regles metier de l'agregat, sans Axon Server ni base de donnees. */
class ReservationAggregateTest {

    private static final String ID = "1-2026";
    private FixtureConfiguration<ReservationAggregate> fixture;

    @BeforeEach
    void setUp() {
        fixture = new AggregateTestFixture<>(ReservationAggregate.class);
    }

    @Test
    void premiereReservationCreeLAgregat() {
        fixture.givenNoPriorActivity()
                .when(new ReserverChambreCommand(ID, 1, 2026, 2, 111))
                .expectSuccessfulHandlerExecution()
                .expectEvents(new EtudiantAffecteEvent(ID, 1, 2026, 2, 111))
                .expectResultMessagePayload(ID);
    }

    @Test
    void deuxiemeEtudiantDansChambreDouble() {
        fixture.given(new EtudiantAffecteEvent(ID, 1, 2026, 2, 111))
                .when(new ReserverChambreCommand(ID, 1, 2026, 2, 222))
                .expectEvents(new EtudiantAffecteEvent(ID, 1, 2026, 2, 222));
    }

    @Test
    void chambreCompleteRefusee() {
        fixture.given(new EtudiantAffecteEvent(ID, 1, 2026, 2, 111),
                        new EtudiantAffecteEvent(ID, 1, 2026, 2, 222))
                .when(new ReserverChambreCommand(ID, 1, 2026, 2, 333))
                .expectNoEvents()
                .expectException(IllegalStateException.class)
                .expectExceptionMessage("Chambre complete");
    }

    @Test
    void etudiantDejaAffecteRefuse() {
        fixture.given(new EtudiantAffecteEvent(ID, 1, 2026, 2, 111))
                .when(new ReserverChambreCommand(ID, 1, 2026, 2, 111))
                .expectNoEvents()
                .expectExceptionMessage("Etudiant deja affecte");
    }

    @Test
    void annulationLibereUnePlace() {
        fixture.given(new EtudiantAffecteEvent(ID, 1, 2026, 2, 111),
                        new EtudiantAffecteEvent(ID, 1, 2026, 2, 222),
                        new EtudiantRetireEvent(ID, 111))
                .when(new ReserverChambreCommand(ID, 1, 2026, 2, 333))
                .expectEvents(new EtudiantAffecteEvent(ID, 1, 2026, 2, 333));
    }

    @Test
    void annulerEtudiantAffecte() {
        fixture.given(new EtudiantAffecteEvent(ID, 1, 2026, 2, 111))
                .when(new AnnulerReservationCommand(ID, 111))
                .expectEvents(new EtudiantRetireEvent(ID, 111));
    }

    @Test
    void annulerEtudiantNonAffecteRefuse() {
        fixture.given(new EtudiantAffecteEvent(ID, 1, 2026, 2, 111))
                .when(new AnnulerReservationCommand(ID, 999))
                .expectNoEvents()
                .expectExceptionMessage("Etudiant non affecte");
    }
}
