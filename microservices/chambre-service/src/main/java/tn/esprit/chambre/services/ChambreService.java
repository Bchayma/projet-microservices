package tn.esprit.chambre.services;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.chambre.client.FoyerClient;
import tn.esprit.chambre.entities.Chambre;
import tn.esprit.chambre.entities.TypeChambre;
import tn.esprit.chambre.repositories.ChambreRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class ChambreService implements IChambreService {
    private final ChambreRepository repo;
    private final FoyerClient foyerClient;

    @Override
    public Chambre addChambre(Chambre chambre) {
        return repo.save(chambre);
    }

    @Override
    public List<Chambre> getAllChambres() {
        return repo.findAll();
    }

    @Override
    public Chambre getChambreById(long idChambre) {
        return repo.findById(idChambre).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
    }

    @Override
    public void deleteChambre(long idChambre) {
        repo.deleteById(idChambre);
    }

    /** L'affectation a un bloc se fait ici, en envoyant idBloc. */
    @Override
    public Chambre updateChambre(Chambre chambre) {
        return repo.save(chambre);
    }

    @Override
    public List<Chambre> getChambresParNomUniversite(String nomUniversite) {
        return repo.findByIdBlocIn(foyerClient.idsBlocs(nomUniversite));
    }

    @Override
    public List<Chambre> getChambresParBlocEtType(long idBloc, TypeChambre typeC) {
        return repo.findByIdBlocAndTypeChambre(idBloc, typeC);
    }

    @Override
    public List<Chambre> getChambresParBloc(long idBloc) {
        return repo.findByIdBloc(idBloc);
    }
}
