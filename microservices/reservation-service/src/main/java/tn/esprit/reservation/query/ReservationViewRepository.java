package tn.esprit.reservation.query;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ReservationViewRepository extends JpaRepository<ReservationView, String> {
    boolean existsByAnneeAndCinsContaining(int annee, Long cin);
}
