package tn.esprit.chambre.entities;

import jakarta.persistence.*;
import lombok.*;

/**
 * Une relation JPA ne traverse pas deux bases : le bloc (foyer-service)
 * est reference par son identifiant.
 */
@Entity
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@ToString
public class Chambre {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private long idChambre;

    private long numeroChambre;

    @Enumerated(EnumType.STRING)
    private TypeChambre typeChambre;

    private Long idBloc;
}
