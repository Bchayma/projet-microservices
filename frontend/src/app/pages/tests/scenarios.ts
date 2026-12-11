/**
 * Scénarios de test exécutés depuis le navigateur, via l'API Gateway.
 * Chaque étape = une requête HTTP (ou une pause), avec le statut attendu et une vérification.
 */

export type Service = 'gateway' | 'foyer' | 'chambre' | 'reservation' | 'axon';
export type Methode = 'GET' | 'POST' | 'PUT' | 'DELETE';

export interface Requete {
  methode: Methode;
  chemin: string;
  corps?: unknown;
}

export interface Reponse {
  /** 0 = erreur réseau (service injoignable) */
  statut: number;
  ms: number;
  corps: any;
  texte: string;
}

export type Ctx = Record<string, any>;
export type Appel = (req: Requete) => Promise<Reponse>;

export interface Etape {
  titre: string;
  services: Service[];
  /** Statut HTTP attendu (étape à requête unique) */
  attendu?: number;
  requete?: (c: Ctx) => Requete;
  /** Vérifie la réponse : renvoie le message de succès, lève une Error sinon */
  verifier?: (r: Reponse, c: Ctx) => string | void;
  /** n requêtes identiques envoyées en parallèle, vérifiées ensemble */
  repetitions?: number;
  verifierTout?: (rs: Reponse[], c: Ctx) => string;
  /** Étape libre (plusieurs requêtes) : renvoie un résumé, lève une Error sinon */
  executer?: (c: Ctx, appel: Appel) => Promise<string>;
  /** Pause en ms (pas de requête) */
  pause?: number;
  /** Exécutée même si une étape précédente a échoué (nettoyage) */
  toujours?: boolean;
}

export interface Scenario {
  id: string;
  titre: string;
  description: string;
  tags: string[];
  avertissement?: string;
  init?: (c: Ctx) => void;
  etapes: Etape[];
}

// ---------- Utilitaires ----------

const hasard = (min: number, max: number) => Math.floor(Math.random() * (max - min)) + min;
const nouveauCin = () => hasard(10000000, 89999999);
const suffixe = () => hasard(1000, 9999);

function verifie(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

async function exiger(p: Promise<Reponse>, statut = 200): Promise<Reponse> {
  const r = await p;
  verifie(r.statut === statut, `HTTP ${r.statut} au lieu de ${statut}`);
  return r;
}

/** Message d'erreur renvoyé par Spring ({"message": ...}) ou texte brut */
export function messageDe(r: Reponse): string {
  return typeof r.corps?.message === 'string' && r.corps.message ? r.corps.message : r.texte;
}

const contient = (r: Reponse, mot: string) => messageDe(r).toLowerCase().includes(mot.toLowerCase());

// ---------- Étapes réutilisables ----------

/** Crée foyer + bloc + chambre en une étape (données propres à chaque lancement) */
function preparer(type: 'SIMPLE' | 'DOUBLE'): Etape {
  return {
    titre: `Préparer les données : foyer, bloc et chambre ${type}`,
    services: ['gateway', 'foyer', 'chambre'],
    executer: async (c, appel) => {
      const s = suffixe();
      const f = await exiger(appel({ methode: 'POST', chemin: '/api/foyers/add', corps: { nomFoyer: `Foyer test ${s}`, capaciteFoyer: 100 } }));
      c['idFoyer'] = f.corps.idFoyer;
      const b = await exiger(appel({ methode: 'POST', chemin: '/api/blocs/add', corps: { nomBloc: `Bloc test ${s}`, capaciteBloc: 20, foyer: { idFoyer: c['idFoyer'] } } }));
      c['idBloc'] = b.corps.idBloc;
      const ch = await exiger(appel({ methode: 'POST', chemin: '/api/chambres/add', corps: { numeroChambre: hasard(100, 9999), typeChambre: type, idBloc: c['idBloc'] } }));
      c['idChambre'] = ch.corps.idChambre;
      return `foyer #${c['idFoyer']}, bloc #${c['idBloc']}, chambre #${c['idChambre']} (${type})`;
    },
  };
}

function creerEtudiant(cle: string, nom: string): Etape {
  return {
    titre: `Créer l'étudiant ${nom}`,
    services: ['gateway', 'reservation'],
    attendu: 200,
    requete: (c) => ({
      methode: 'POST',
      chemin: '/api/etudiants/add',
      corps: { nomEtudiant: nom, prenomEtudiant: 'Test', cinEtudiant: c[cle], dateNaissance: '2002-01-01' },
    }),
    verifier: (r, c) => `CIN ${c[cle]}, id #${r.corps?.idEtudiant}`,
  };
}

const reservation = (c: Ctx, cle: string): Requete => ({
  methode: 'POST',
  chemin: `/api/reservations/commandes?idChambre=${c['idChambre']}&cinEtudiant=${c[cle]}`,
});

function reserverOk(cle: string, nom: string): Etape {
  return {
    titre: `Réserver pour ${nom}`,
    services: ['gateway', 'reservation', 'chambre', 'axon'],
    attendu: 200,
    requete: (c) => reservation(c, cle),
    verifier: (r, c) => {
      c['idReservation'] = r.texte;
      return `Commande acceptée par l'agrégat ${r.texte} → EtudiantAffecteEvent`;
    },
  };
}

const projection: Etape = {
  titre: 'Attendre la mise à jour de la projection (cohérence à terme)',
  services: ['axon', 'reservation'],
  pause: 1000,
};

function lire(nbCins: number, estValide: boolean): Etape {
  return {
    titre: `Lire la réservation : ${nbCins} CIN, estValide = ${estValide}`,
    services: ['gateway', 'reservation'],
    attendu: 200,
    requete: (c) => ({ methode: 'GET', chemin: `/api/reservations/get?idReservation=${c['idReservation']}` }),
    verifier: (r) => {
      verifie(!!r.corps, 'réservation introuvable dans le modèle de lecture');
      verifie(r.corps.cins?.length === nbCins, `${r.corps.cins?.length} CIN au lieu de ${nbCins}`);
      verifie(r.corps.estValide === estValide, `estValide = ${r.corps.estValide} au lieu de ${estValide}`);
      return `Modèle de lecture : ${r.corps.cins.length}/${r.corps.capacite} places prises, estValide = ${r.corps.estValide}`;
    },
  };
}

const disponibilite = (c: Ctx): Requete => ({ methode: 'GET', chemin: `/api/reservations/chambres/${c['idChambre']}/disponibilite` });
const chaos = (mode: string): Requete => ({ methode: 'POST', chemin: `/api/chambres/chaos?mode=${mode}` });

// ---------- Scénarios ----------

export const SCENARIOS: Scenario[] = [
  {
    id: 'cqrs',
    titre: 'Parcours de réservation (CQRS + Axon)',
    description:
      "Chambre DOUBLE et 3 étudiants : l'agrégat refuse la 3e réservation, la projection suit les événements, l'annulation libère une place.",
    tags: ['CQRS', 'Axon', 'Règles métier'],
    init: (c) => {
      const base = nouveauCin();
      [c['cin1'], c['cin2'], c['cin3']] = [base, base + 1, base + 2];
    },
    etapes: [
      {
        titre: 'Créer un foyer',
        services: ['gateway', 'foyer'],
        attendu: 200,
        requete: () => ({ methode: 'POST', chemin: '/api/foyers/add', corps: { nomFoyer: `Foyer test ${suffixe()}`, capaciteFoyer: 100 } }),
        verifier: (r, c) => `foyer #${(c['idFoyer'] = r.corps.idFoyer)}`,
      },
      {
        titre: 'Créer un bloc dans ce foyer',
        services: ['gateway', 'foyer'],
        attendu: 200,
        requete: (c) => ({ methode: 'POST', chemin: '/api/blocs/add', corps: { nomBloc: `Bloc test ${suffixe()}`, capaciteBloc: 20, foyer: { idFoyer: c['idFoyer'] } } }),
        verifier: (r, c) => `bloc #${(c['idBloc'] = r.corps.idBloc)}`,
      },
      {
        titre: 'Créer une chambre DOUBLE (2 places) dans ce bloc',
        services: ['gateway', 'chambre'],
        attendu: 200,
        requete: (c) => ({ methode: 'POST', chemin: '/api/chambres/add', corps: { numeroChambre: hasard(100, 9999), typeChambre: 'DOUBLE', idBloc: c['idBloc'] } }),
        verifier: (r, c) => `chambre #${(c['idChambre'] = r.corps.idChambre)}, idBloc = ${r.corps.idBloc}`,
      },
      creerEtudiant('cin1', 'Étudiant 1'),
      creerEtudiant('cin2', 'Étudiant 2'),
      creerEtudiant('cin3', 'Étudiant 3'),
      reserverOk('cin1', "l'étudiant 1"),
      reserverOk('cin2', "l'étudiant 2"),
      {
        titre: "Réserver pour l'étudiant 3 : chambre complète",
        services: ['gateway', 'reservation', 'chambre', 'axon'],
        attendu: 409,
        requete: (c) => reservation(c, 'cin3'),
        verifier: (r) => {
          verifie(contient(r, 'complete'), `message inattendu : ${messageDe(r)}`);
          return `Refus de l'agrégat : « ${messageDe(r)} »`;
        },
      },
      projection,
      lire(2, false),
      {
        titre: "Réserver une 2e fois pour l'étudiant 1 : refusé",
        services: ['gateway', 'reservation'],
        attendu: 409,
        requete: (c) => reservation(c, 'cin1'),
        verifier: (r) => `Contrôle via le modèle de lecture : « ${messageDe(r)} »`,
      },
      {
        titre: "Annuler la réservation de l'étudiant 1",
        services: ['gateway', 'reservation', 'axon'],
        attendu: 200,
        requete: (c) => ({ methode: 'DELETE', chemin: `/api/reservations/commandes/${c['idReservation']}/etudiants/${c['cin1']}` }),
        verifier: () => 'Commande acceptée → EtudiantRetireEvent',
      },
      projection,
      lire(1, true),
      reserverOk('cin3', "l'étudiant 3 (place libérée)"),
    ],
  },
  {
    id: 'regles',
    titre: 'Règles métier et cas d’erreur',
    description: 'Les refus renvoient le bon code HTTP : 404 pour une ressource absente, 409 pour une règle métier violée.',
    tags: ['Validation', 'Codes HTTP'],
    init: (c) => {
      c['cinA'] = nouveauCin();
      c['cinB'] = c['cinA'] + 1;
      c['cinInconnu'] = nouveauCin();
    },
    etapes: [
      preparer('SIMPLE'),
      {
        titre: 'Réserver pour un étudiant inexistant',
        services: ['gateway', 'reservation'],
        attendu: 404,
        requete: (c) => reservation(c, 'cinInconnu'),
        verifier: (r) => `« ${messageDe(r)} »`,
      },
      creerEtudiant('cinA', 'Étudiant A'),
      creerEtudiant('cinB', 'Étudiant B'),
      {
        titre: 'Réserver une chambre inexistante',
        services: ['gateway', 'reservation', 'chambre'],
        attendu: 404,
        requete: (c) => ({ methode: 'POST', chemin: `/api/reservations/commandes?idChambre=999999999&cinEtudiant=${c['cinA']}` }),
        verifier: (r) => `chambre-service répond 404, sans réessai : « ${messageDe(r)} »`,
      },
      reserverOk('cinA', "l'étudiant A"),
      {
        titre: "Réserver la même chambre SIMPLE pour l'étudiant B : complète",
        services: ['gateway', 'reservation', 'chambre', 'axon'],
        attendu: 409,
        requete: (c) => reservation(c, 'cinB'),
        verifier: (r) => `« ${messageDe(r)} »`,
      },
      {
        titre: "Annuler pour l'étudiant B, qui n'est pas affecté",
        services: ['gateway', 'reservation', 'axon'],
        attendu: 409,
        requete: (c) => ({ methode: 'DELETE', chemin: `/api/reservations/commandes/${c['idReservation']}/etudiants/${c['cinB']}` }),
        verifier: (r) => `« ${messageDe(r)} »`,
      },
    ],
  },
  {
    id: 'feign',
    titre: 'Communication entre services (Feign + Eureka)',
    description:
      "chambre-service interroge foyer-service, reservation-service interroge chambre-service : chaque base ne contient que ses propres tables.",
    tags: ['Feign', 'Eureka', 'Base par service'],
    etapes: [
      preparer('DOUBLE'),
      {
        titre: 'Créer une université',
        services: ['gateway', 'foyer'],
        attendu: 200,
        requete: (c) => ({ methode: 'POST', chemin: '/api/univeristes/add', corps: { nomUniversite: (c['nomUniv'] = `Univ test ${suffixe()}`), adresse: 'Tunis' } }),
        verifier: (r) => `université #${r.corps.idUniversite} « ${r.corps.nomUniversite} »`,
      },
      {
        titre: "Affecter le foyer à l'université",
        services: ['gateway', 'foyer'],
        attendu: 200,
        requete: (c) => ({ methode: 'PUT', chemin: `/api/univeristes/affecter-foyer-universite?idFoyer=${c['idFoyer']}&nomUniversite=${encodeURIComponent(c['nomUniv'])}` }),
        verifier: (r, c) => `foyer #${c['idFoyer']} → ${r.corps?.nomUniversite}`,
      },
      {
        titre: "Chambres par nom d'université (chambre-service → foyer-service)",
        services: ['gateway', 'chambre', 'foyer'],
        attendu: 200,
        requete: (c) => ({ methode: 'GET', chemin: `/api/chambres/get-par-nom-universite?nomUniversite=${encodeURIComponent(c['nomUniv'])}` }),
        verifier: (r, c) => {
          const ids = (r.corps as any[]).map((ch) => ch.idChambre);
          verifie(ids.includes(c['idChambre']), `chambre #${c['idChambre']} absente de [${ids}]`);
          return `foyer-service renvoie les blocs, chambre_db les chambres : [${ids.join(', ')}]`;
        },
      },
      {
        titre: 'Disponibilité de la chambre (reservation-service → chambre-service)',
        services: ['gateway', 'reservation', 'chambre'],
        attendu: 200,
        requete: disponibilite,
        verifier: (r) => `ChambreDto reçu : n° ${r.corps.chambre.numeroChambre}, ${r.corps.chambre.typeChambre}`,
      },
    ],
  },
  {
    id: 'lb',
    titre: 'Équilibrage de charge',
    description:
      'La Gateway répartit les appels entre les instances de chambre-service enregistrées dans Eureka. Pour en voir deux : docker compose up -d --scale chambre-service=2.',
    tags: ['Load balancing', 'Eureka'],
    etapes: [
      {
        titre: '6 appels à /api/chambres/instance',
        services: ['gateway', 'chambre'],
        repetitions: 6,
        requete: () => ({ methode: 'GET', chemin: '/api/chambres/instance' }),
        verifierTout: (rs) => {
          verifie(rs.every((r) => r.statut === 200), `statuts : ${rs.map((r) => r.statut).join(', ')}`);
          const instances = [...new Set(rs.map((r) => r.texte))];
          return instances.length > 1
            ? `${instances.length} instances se partagent les appels : ${instances.join(' | ')}`
            : `1 seule instance : ${instances[0]} (lancez --scale chambre-service=2 pour voir l'alternance)`;
        },
      },
    ],
  },
  {
    id: 'ratelimiter',
    titre: 'Rate limiter (5 requêtes / seconde)',
    description: "12 requêtes simultanées : au-delà de 5 par seconde, Resilience4j répond 429 au lieu de surcharger le service.",
    tags: ['Resilience4j', 'Rate limiter'],
    etapes: [
      preparer('SIMPLE'),
      {
        titre: '12 appels simultanés à la disponibilité',
        services: ['gateway', 'reservation', 'chambre'],
        repetitions: 12,
        requete: disponibilite,
        verifierTout: (rs) => {
          const ok = rs.filter((r) => r.statut === 200).length;
          const refus = rs.filter((r) => r.statut === 429).length;
          verifie(refus > 0, `aucun 429 (${ok} réponses 200)`);
          verifie(ok > 0, 'aucune réponse 200');
          return `${ok} acceptées (200), ${refus} limitées (429)`;
        },
      },
      // Sans cette pause, le scénario suivant recevrait encore des 429
      { titre: 'Attendre le renouvellement du quota (1 s)', services: ['reservation'], pause: 1500, toujours: true },
    ],
  },
  {
    id: 'resilience',
    titre: 'Résilience : réponse corrompue et circuit breaker',
    description:
      "chambre-service renvoie des données invalides : 3 essais puis fallback 503, le circuit s'ouvre, puis se referme après 10 s une fois le service rétabli.",
    tags: ['Resilience4j', 'Retry', 'Circuit breaker', 'Fallback'],
    avertissement:
      "Modifie l'état de chambre-service pendant ~20 s (remis à la normale à la fin). Avec 2 instances, seule l'une d'elles est perturbée.",
    etapes: [
      preparer('SIMPLE'),
      {
        titre: 'Appel normal',
        services: ['gateway', 'reservation', 'chambre'],
        attendu: 200,
        requete: disponibilite,
        verifier: () => 'Circuit fermé, réponse valide',
      },
      {
        titre: 'Activer le chaos « réponse corrompue » sur chambre-service',
        services: ['gateway', 'chambre'],
        attendu: 200,
        requete: () => chaos('corrompu'),
        verifier: () => 'chambre-service renvoie désormais { idChambre: -1, typeChambre: "???" }',
      },
      ...[1, 2, 3].map(
        (n): Etape => ({
          titre: `Appel ${n} avec réponse corrompue`,
          services: ['gateway', 'reservation', 'chambre'],
          attendu: 503,
          requete: disponibilite,
          // ~1 s = 3 essais espacés de 500 ms ; quelques ms = circuit déjà ouvert, chambre-service n'est plus appelé
          verifier: (r) =>
            r.ms >= 500
              ? `${r.ms} ms : réponse rejetée, 3 essais puis fallback « ${messageDe(r)} »`
              : `${r.ms} ms : le circuit vient de s'ouvrir, refus immédiat sans appeler chambre-service`,
        }),
      ),
      {
        titre: 'Remettre chambre-service à la normale',
        services: ['gateway', 'chambre'],
        attendu: 200,
        requete: () => chaos('none'),
        verifier: () => 'chaos désactivé',
        toujours: true,
      },
      {
        titre: 'Appel immédiat : circuit OUVERT, refusé sans appeler chambre-service',
        services: ['gateway', 'reservation'],
        attendu: 503,
        requete: disponibilite,
        verifier: (r) => `${r.ms} ms : refus immédiat du circuit breaker`,
      },
      { titre: 'Attendre le passage en demi-ouverture (10 s)', services: ['reservation'], pause: 11000 },
      {
        titre: 'Appel de test : le circuit se referme',
        services: ['gateway', 'reservation', 'chambre'],
        attendu: 200,
        requete: disponibilite,
        verifier: () => 'Service rétabli, circuit refermé',
      },
    ],
  },
];
