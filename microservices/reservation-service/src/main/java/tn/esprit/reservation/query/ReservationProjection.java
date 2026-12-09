package tn.esprit.reservation.query;

import lombok.RequiredArgsConstructor;
import org.axonframework.config.ProcessingGroup;
import org.axonframework.eventhandling.EventHandler;
import org.axonframework.queryhandling.QueryHandler;
import org.springframework.stereotype.Component;
import tn.esprit.reservation.event.EtudiantAffecteEvent;
import tn.esprit.reservation.event.EtudiantRetireEvent;


@Component
@ProcessingGroup("reservations")
@RequiredArgsConstructor
public class ReservationProjection {
    private final ReservationViewRepository repo;

    @EventHandler
    public void on(EtudiantAffecteEvent e) {
        ReservationView v = repo.findById(e.id()).orElseGet(ReservationView::new);
        v.setId(e.id());
        v.setIdChambre(e.idChambre());
        v.setAnnee(e.annee());
        v.setCapacite(e.capacite());
        v.getCins().add(e.cin());
        v.setEstValide(v.getCins().size() < v.getCapacite());
        repo.save(v);
    }

    @EventHandler
    public void on(EtudiantRetireEvent e) {
        repo.findById(e.id()).ifPresent(v -> {
            v.getCins().remove(e.cin());
            v.setEstValide(v.getCins().size() < v.getCapacite());
            repo.save(v);
        });
    }

    @QueryHandler
    public ReservationsListe handle(TrouverToutesQuery q) {
        return new ReservationsListe(repo.findAll().stream().map(ReservationReponse::de).toList());
    }

    @QueryHandler
    public ReservationReponse handle(TrouverParIdQuery q) {
        return repo.findById(q.id()).map(ReservationReponse::de).orElse(null);
    }

    @QueryHandler
    public Boolean handle(EtudiantAReserveQuery q) {
        return repo.existsByAnneeAndCinsContaining(q.annee(), q.cin());
    }
}
