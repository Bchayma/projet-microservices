package tn.esprit.foyer.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import lombok.experimental.FieldDefaults;

import java.util.Set;

@Entity
@Getter
@Setter
@AllArgsConstructor
@NoArgsConstructor
@Builder
@ToString
@FieldDefaults(level = AccessLevel.PRIVATE)
public class Foyer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Setter(AccessLevel.NONE)
    long idFoyer;

    String nomFoyer;

    long capaciteFoyer;

    @ToString.Exclude
    @OneToOne(mappedBy = "foyer")
    @JsonIgnore
    Universite universite;

    @JsonIgnore
    @ToString.Exclude
    @OneToMany(mappedBy = "foyer", cascade = CascadeType.ALL)
    Set<Bloc> blocs;
}
