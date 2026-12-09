package tn.esprit.foyer.services;

import tn.esprit.foyer.entities.Universite;

import java.util.List;

public interface IUniversiteService {
    Universite addUniversite(Universite universite);

    List<Universite> getAllUniversites();

    Universite getUniversiteById(long idUniversite);

    void deleteUniversite(long idUniversite);

    Universite updateUniversite(Universite universite);

    Universite affecterFoyerAUniversite(long idFoyer, String nomUniversite);

    Universite desaffecterFoyerAUniversite(long idUniversite);
}
