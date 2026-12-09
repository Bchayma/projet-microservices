package tn.esprit.reservation.controllers;

import lombok.RequiredArgsConstructor;
import org.axonframework.commandhandling.gateway.CommandGateway;
import org.axonframework.messaging.responsetypes.ResponseTypes;
import org.axonframework.queryhandling.QueryGateway;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.reservation.client.ChambreGateway;
import tn.esprit.reservation.command.AnnulerReservationCommand;
import tn.esprit.reservation.command.ReserverChambreCommand;
import tn.esprit.reservation.etudiant.EtudiantRepository;
import tn.esprit.reservation.query.EtudiantAReserveQuery;

import java.time.Year;
import java.time.ZoneId;

/** Cote ecriture (commandes) du CQRS. */
@RestController
@RequestMapping("/api/reservations/commandes")
@RequiredArgsConstructor
public class ReservationCommandController {
    private static final ZoneId ZONE = ZoneId.of("Africa/Tunis");

    private final CommandGateway commands;
    private final QueryGateway queries;
    private final ChambreGateway chambres;
    private final EtudiantRepository etudiants;

    @PostMapping
    public String reserver(@RequestParam("idChambre") long idChambre, @RequestParam("cinEtudiant") long cin) {
        if (etudiants.findByCinEtudiant(cin) == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Etudiant introuvable");
        }
        int annee = Year.now(ZONE).getValue();
        Boolean dejaReserve = queries.query(new EtudiantAReserveQuery(cin, annee),
                ResponseTypes.instanceOf(Boolean.class)).join();
        if (Boolean.TRUE.equals(dejaReserve)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Reservation deja existante");
        }
        int capacite = switch (chambres.getChambre(idChambre).typeChambre()) {
            case "SIMPLE" -> 1;
            case "DOUBLE" -> 2;
            default -> 3;
        };
        return commands.sendAndWait(new ReserverChambreCommand(idChambre + "-" + annee, idChambre, annee, capacite, cin));
    }

    @DeleteMapping("/{id}/etudiants/{cin}")
    public void annuler(@PathVariable("id") String id, @PathVariable("cin") long cin) {
        commands.sendAndWait(new AnnulerReservationCommand(id, cin));
    }
}
