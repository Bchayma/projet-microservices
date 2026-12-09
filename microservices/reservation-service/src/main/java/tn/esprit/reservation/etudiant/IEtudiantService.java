package tn.esprit.reservation.etudiant;

import java.util.List;

public interface IEtudiantService {
    Etudiant addEtudiant(Etudiant etudiant);

    List<Etudiant> getAllEtudiants();

    Etudiant getEtudiantById(long idEtudiant);

    void deleteEtudiant(long idEtudiant);

    Etudiant updateEtudiant(Etudiant etudiant);
}
