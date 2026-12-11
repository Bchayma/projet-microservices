/**
 * Scénarios de test exécutés depuis le navigateur, via l'API Gateway.
 * Chaque étape = une requête HTTP, une pause, une attente active ou une action manuelle
 * (commande à lancer dans un terminal, par exemple arrêter un conteneur).
 */

export type Service = 'gateway' | 'foyer' | 'chambre' | 'reservation' | 'axon' | 'mysql' | 'vous';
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
/** Affiche un message pendant une étape longue */
export type Progres = (message: string) => void;

export interface ActionManuelle {
  /** Ce qu'il faut faire, en une phrase */
  consigne: string;
  /** Commande à lancer depuis le dossier microservices/ (PowerShell) */
  commande: string;
  /** Clé posée dans le contexte une fois l'action confirmée */
  marque?: string;
}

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
  executer?: (c: Ctx, appel: Appel, progres: Progres) => Promise<string>;
  /** Pause en ms (pas de requête) */
  pause?: number;
  /** Action à faire par la personne qui lance le test */
  manuel?: ActionManuelle;
  /** Attente active : interroge l'API jusqu'à ce que la condition soit remplie */
  sonde?: boolean;
  /** Exécutée même si une étape précédente a échoué (nettoyage) */
  toujours?: boolean;
  /** Condition d'exécution : sinon l'étape est sautée */
  si?: (c: Ctx) => boolean;
}

export interface Scenario {
  id: string;
  titre: string;
  description: string;
  tags: string[];
  groupe: 'fonctionnel' | 'defaillance';
  avertissement?: string;
  init?: (c: Ctx) => void;
  etapes: Etape[];
}

// ---------- Utilitaires ----------

const hasard = (min: number, max: number) => Math.floor(Math.random() * (max - min)) + min;
const nouveauCin = () => hasard(10000000, 89999999);
const suffixe = () => hasard(1000, 9999);
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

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

/** 503 produit par le fallback de reservation-service (et non par la Gateway) */
const estFallback = (r: Reponse) => r.statut === 503 && contient(r, 'indisponible');

/** Une étape manuelle demande une action une seule fois, donc pas une étape à relancer en boucle */
export const estManuel = (s: Scenario) => s.etapes.some((e) => !!e.manuel);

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
const instance: Requete = { methode: 'GET', chemin: '/api/chambres/instance' };

const appelNormal: Etape = {
  titre: 'Appel normal avant la panne',
  services: ['gateway', 'reservation', 'chambre'],
  attendu: 200,
  requete: disponibilite,
  verifier: () => 'Tout fonctionne : circuit fermé, réponse valide',
};

/** Étape où la personne lance une commande, puis clique sur « C'est fait » */
function action(titre: string, services: Service[], manuel: ActionManuelle, extra: Partial<Etape> = {}): Etape {
  return { titre, services: ['vous', ...services], manuel, ...extra };
}

/** Interroge l'API toutes les 3 s jusqu'à ce que la condition soit vraie */
function attendre(
  titre: string,
  services: Service[],
  requete: (c: Ctx) => Requete,
  condition: (r: Reponse) => boolean,
  succes: (r: Reponse, secondes: number) => string,
  extra: Partial<Etape> = {},
  maxSecondes = 180,
): Etape {
  return {
    titre,
    services,
    sonde: true,
    ...extra,
    executer: async (c, appel, progres) => {
      const t0 = Date.now();
      let dernier: Reponse | undefined;
      for (let n = 1; Date.now() - t0 < maxSecondes * 1000; n++) {
        dernier = await appel(requete(c));
        const s = Math.round((Date.now() - t0) / 1000);
        if (condition(dernier)) return succes(dernier, s);
        progres(`Essai ${n} (${s} s) : reçu ${dernier.statut || 'erreur réseau'}, nouvel essai dans 3 s…`);
        await dormir(3000);
      }
      throw new Error(`Toujours pas prêt après ${maxSecondes} s (dernier statut : ${dernier?.statut ?? '?'})`);
    },
  };
}

/** Le service est revenu : on attend une réponse 200 (le circuit se referme au passage) */
const retourALaNormale = (quoi: string): Etape =>
  attendre(
    `Attendre le retour à la normale (${quoi})`,
    ['gateway', 'reservation', 'chambre'],
    disponibilite,
    (r) => r.statut === 200,
    (_r, s) => `Réponse 200 après ${s} s : service rétabli, circuit refermé`,
    { toujours: true, si: (c) => !!c['panne'] },
  );

const fallbackAttendu = (cause: string) => (r: Reponse) => {
  verifie(estFallback(r), `503 inattendu : ${messageDe(r)}`);
  return `${r.ms} ms : ${cause}, 3 essais puis fallback « ${messageDe(r)} »`;
};

// ---------- Scénarios ----------

export const SCENARIOS: Scenario[] = [
  {
    id: 'cqrs',
    groupe: 'fonctionnel',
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
    groupe: 'fonctionnel',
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
    groupe: 'fonctionnel',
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
    id: 'ratelimiter',
    groupe: 'fonctionnel',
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
    id: 'lb',
    groupe: 'fonctionnel',
    titre: 'Équilibrage de charge entre 2 instances (Spring Cloud LoadBalancer)',
    description:
      "On démarre une 2e instance de chambre-service : elle s'enregistre dans Eureka, puis la Gateway (lb://chambre-service) alterne les appels entre les deux.",
    tags: ['Load balancing', 'Eureka', 'Gateway'],
    avertissement: "Demande 2 commandes : démarrer une 2e instance, puis revenir à une seule à la fin (sinon les tests de défaillance ne perturberaient qu'une instance sur deux).",
    etapes: [
      action('Démarrer une 2e instance de chambre-service', ['chambre'], {
        consigne: 'Dans un terminal ouvert dans le dossier microservices, lancez une 2e copie de chambre-service.',
        commande: 'docker compose up -d --scale chambre-service=2',
        marque: 'panne',
      }),
      {
        titre: "Attendre que la Gateway voie les 2 instances (enregistrement Eureka)",
        services: ['gateway', 'chambre'],
        sonde: true,
        executer: async (c, appel, progres) => {
          const t0 = Date.now();
          for (let n = 1; Date.now() - t0 < 180_000; n++) {
            const rs = await Promise.all([1, 2, 3, 4].map(() => appel(instance)));
            const vues = new Set(rs.filter((r) => r.statut === 200).map((r) => r.texte));
            const s = Math.round((Date.now() - t0) / 1000);
            if (vues.size > 1) return `${vues.size} instances visibles après ${s} s`;
            progres(`Essai ${n} (${s} s) : ${vues.size} instance visible, la 2e démarre ou n'est pas encore dans Eureka…`);
            await dormir(3000);
          }
          throw new Error("La 2e instance n'est pas apparue en 3 min (docker compose ps chambre-service)");
        },
      },
      {
        titre: '8 appels à /api/chambres/instance : les instances alternent',
        services: ['gateway', 'chambre'],
        repetitions: 8,
        requete: () => instance,
        verifierTout: (rs) => {
          verifie(rs.every((r) => r.statut === 200), `statuts : ${rs.map((r) => r.statut).join(', ')}`);
          const compte = new Map<string, number>();
          rs.forEach((r) => compte.set(r.texte, (compte.get(r.texte) ?? 0) + 1));
          verifie(compte.size > 1, `une seule instance a répondu : ${rs[0].texte}`);
          return [...compte].map(([nom, n]) => `${n} appels → ${nom}`).join(' | ');
        },
      },
      action(
        'Revenir à une seule instance',
        ['chambre'],
        { consigne: 'Arrêtez la 2e copie de chambre-service.', commande: 'docker compose up -d --scale chambre-service=1' },
        { toujours: true, si: (c) => !!c['panne'] },
      ),
      {
        titre: "Attendre que la Gateway n'utilise plus que l'instance restante",
        services: ['gateway', 'chambre'],
        sonde: true,
        toujours: true,
        si: (c) => !!c['panne'],
        executer: async (c, appel, progres) => {
          const t0 = Date.now();
          for (let n = 1; Date.now() - t0 < 180_000; n++) {
            const rs = [];
            for (let i = 0; i < 4; i++) rs.push(await appel(instance));
            const vues = new Set(rs.map((r) => r.texte));
            const s = Math.round((Date.now() - t0) / 1000);
            if (rs.every((r) => r.statut === 200) && vues.size === 1) return `Une seule instance répond après ${s} s : ${rs[0].texte}`;
            progres(`Essai ${n} (${s} s) : la Gateway connaît encore l'instance arrêtée (cache de 35 s)…`);
            await dormir(3000);
          }
          throw new Error("La Gateway répond encore avec 2 instances ou des erreurs après 3 min");
        },
      },
    ],
  },

  // ---------- Les 5 défaillances du cahier des charges ----------
  {
    id: 'd1',
    groupe: 'defaillance',
    titre: 'Défaillance 1 : disponibilité (chambre-service arrêté)',
    description:
      "On arrête chambre-service : reservation-service ne peut plus le joindre, réessaie 3 fois, renvoie un 503 propre (fallback), puis le circuit s'ouvre. Au redémarrage, tout revient sans intervention.",
    tags: ['Retry', 'Circuit breaker', 'Fallback'],
    avertissement: "Demande d'arrêter puis de redémarrer chambre-service (≈ 1 min).",
    etapes: [
      preparer('SIMPLE'),
      appelNormal,
      action('Arrêter chambre-service', ['chambre'], {
        consigne: 'Dans un terminal ouvert dans le dossier microservices, arrêtez le conteneur chambre-service.',
        commande: 'docker compose stop chambre-service',
        marque: 'panne',
      }),
      {
        titre: 'Appel pendant la panne : 503 propre, pas d’erreur 500',
        services: ['gateway', 'reservation'],
        attendu: 503,
        requete: disponibilite,
        verifier: fallbackAttendu('chambre-service injoignable'),
      },
      {
        titre: "Appels suivants : le circuit s'ouvre et refuse immédiatement",
        services: ['gateway', 'reservation'],
        executer: async (c, appel) => {
          const durees: number[] = [];
          for (let i = 0; i < 3; i++) {
            const r = await appel(disponibilite(c));
            verifie(estFallback(r), `HTTP ${r.statut} au lieu du 503 du fallback`);
            durees.push(r.ms);
          }
          return `3 × 503 en ${durees.join(' / ')} ms : une fois le circuit ouvert, chambre-service n'est plus appelé`;
        },
      },
      action(
        'Redémarrer chambre-service',
        ['chambre'],
        { consigne: 'Redémarrez le conteneur chambre-service.', commande: 'docker compose start chambre-service' },
        { toujours: true, si: (c) => !!c['panne'] },
      ),
      retourALaNormale('démarrage + enregistrement Eureka'),
    ],
  },
  {
    id: 'd2',
    groupe: 'defaillance',
    titre: 'Défaillance 2 : temps de réponse (latence de 7 s)',
    description:
      "chambre-service met 7 s à répondre. Appelé directement, on attend 7 s ; appelé par reservation-service, Feign coupe chaque essai à 5 s (readTimeout), puis le fallback répond 503.",
    tags: ['Timeout Feign', 'Retry', 'Fallback'],
    avertissement: "Ralentit chambre-service pendant ≈ 30 s (remis à la normale à la fin). Avec 2 instances, seule l'une d'elles est ralentie.",
    etapes: [
      preparer('SIMPLE'),
      appelNormal,
      {
        titre: 'Activer le chaos « latence » sur chambre-service',
        services: ['gateway', 'chambre'],
        attendu: 200,
        requete: (c) => ((c['panne'] = true), chaos('latence')),
        verifier: () => 'chambre-service attend désormais 7 s avant chaque réponse',
      },
      {
        titre: 'Appel direct à chambre-service : 7 s d’attente',
        services: ['gateway', 'chambre'],
        attendu: 200,
        requete: (c) => ({ methode: 'GET', chemin: `/api/chambres/get?idChambre=${c['idChambre']}` }),
        verifier: (r) => {
          verifie(r.ms >= 6500, `réponse en ${r.ms} ms : la latence n'est pas active`);
          return `${r.ms} ms : sans protection, l'appelant reste bloqué`;
        },
      },
      {
        titre: 'Appel via reservation-service : coupé à 5 s',
        services: ['gateway', 'reservation', 'chambre'],
        attendu: 503,
        requete: disponibilite,
        verifier: (r) => {
          verifie(estFallback(r), `503 inattendu : ${messageDe(r)}`);
          verifie(r.ms >= 5000, `${r.ms} ms : trop rapide pour un timeout`);
          return `${r.ms} ms : chaque essai abandonné à 5 s (readTimeout), puis fallback « ${messageDe(r)} »`;
        },
      },
      {
        titre: 'Remettre chambre-service à la normale',
        services: ['gateway', 'chambre'],
        attendu: 200,
        requete: () => chaos('none'),
        verifier: () => 'chaos désactivé',
        toujours: true,
        si: (c) => !!c['panne'],
      },
      retourALaNormale('fin de la latence'),
    ],
  },
  {
    id: 'd3',
    groupe: 'defaillance',
    titre: 'Défaillance 3 : réponse incorrecte (données corrompues)',
    description:
      "chambre-service renvoie des données invalides : 3 essais puis fallback 503, le circuit s'ouvre, puis se referme après 10 s une fois le service rétabli.",
    tags: ['Validation', 'Retry', 'Circuit breaker', 'Fallback'],
    avertissement:
      "Modifie l'état de chambre-service pendant ≈ 20 s (remis à la normale à la fin). Avec 2 instances, seule l'une d'elles est perturbée.",
    etapes: [
      preparer('SIMPLE'),
      appelNormal,
      {
        titre: 'Activer le chaos « réponse corrompue » sur chambre-service',
        services: ['gateway', 'chambre'],
        attendu: 200,
        requete: (c) => ((c['panne'] = true), chaos('corrompu')),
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
  {
    id: 'd4',
    groupe: 'defaillance',
    titre: 'Défaillance 4 : erreur réseau (URL mal configurée)',
    description:
      "On donne à reservation-service une mauvaise adresse pour chambre-service (localhost:9999) : connexion refusée, 3 essais, fallback 503. On remet ensuite la configuration d'origine.",
    tags: ['Config Server', 'Retry', 'Fallback'],
    avertissement: "Demande de modifier config-repo/reservation-service.yml et de redémarrer reservation-service, deux fois (≈ 2 min au total).",
    etapes: [
      preparer('SIMPLE'),
      appelNormal,
      action('Mettre une mauvaise URL pour chambre-service, puis redémarrer reservation-service', ['reservation'], {
        consigne:
          "Dans PowerShell, depuis le dossier microservices : la commande écrit clients.chambre.url = http://localhost:9999 dans config-repo/reservation-service.yml, puis redémarre reservation-service pour qu'il relise sa configuration.",
        commande:
          `$f = "$PWD\\config-repo\\reservation-service.yml"; [IO.File]::WriteAllText($f, ([IO.File]::ReadAllText($f) -replace '(?m)^(\\s+)url:[ \\t]*\\r?$', '$1url: http://localhost:9999')); docker compose restart reservation-service`,
        marque: 'panne',
      }),
      attendre(
        'Attendre le redémarrage de reservation-service avec la mauvaise URL',
        ['gateway', 'reservation'],
        disponibilite,
        estFallback,
        (r, s) => `reservation-service répond de nouveau après ${s} s, avec la mauvaise URL : ${r.ms} ms, fallback « ${messageDe(r)} »`,
      ),
      {
        titre: 'Appel avec la mauvaise URL : connexion refusée, 503 propre',
        services: ['gateway', 'reservation'],
        attendu: 503,
        requete: disponibilite,
        verifier: fallbackAttendu('connexion refusée sur localhost:9999 (Eureka contourné)'),
      },
      action(
        'Remettre la bonne configuration, puis redémarrer reservation-service',
        ['reservation'],
        {
          consigne: 'Annulez la modification du fichier (git) et redémarrez reservation-service.',
          commande: 'git checkout -- config-repo/reservation-service.yml; docker compose restart reservation-service',
        },
        { toujours: true, si: (c) => !!c['panne'] },
      ),
      retourALaNormale('redémarrage de reservation-service'),
    ],
  },
  {
    id: 'd5',
    groupe: 'defaillance',
    titre: 'Défaillance 5 : dépendance externe (base MySQL de chambre-service arrêtée)',
    description:
      "On arrête mysql-chambre : chambre-service répond en erreur après 3 s (timeout de connexion Hikari), reservation-service réessaie puis renvoie un 503 propre. Au redémarrage de la base, le pool se reconnecte seul.",
    tags: ['Hikari', 'Retry', 'Fallback'],
    avertissement: "Demande d'arrêter puis de redémarrer le conteneur mysql-chambre (≈ 1 min).",
    etapes: [
      preparer('SIMPLE'),
      appelNormal,
      action('Arrêter la base de chambre-service', ['mysql'], {
        consigne: 'Dans un terminal ouvert dans le dossier microservices, arrêtez le conteneur mysql-chambre.',
        commande: 'docker compose stop mysql-chambre',
        marque: 'panne',
      }),
      {
        titre: 'Appel direct à chambre-service : erreur serveur, base injoignable',
        services: ['gateway', 'chambre', 'mysql'],
        requete: (c) => ({ methode: 'GET', chemin: `/api/chambres/get?idChambre=${c['idChambre']}` }),
        verifier: (r) => {
          verifie(r.statut >= 500, `HTTP ${r.statut} : la base répond encore ?`);
          return `HTTP ${r.statut} en ${r.ms} ms : chambre-service ne peut pas lire chambre_db`;
        },
      },
      {
        titre: 'Appel via reservation-service : 503 propre',
        services: ['gateway', 'reservation', 'chambre', 'mysql'],
        attendu: 503,
        requete: disponibilite,
        verifier: fallbackAttendu('chambre-service en erreur (base arrêtée)'),
      },
      action(
        'Redémarrer la base de chambre-service',
        ['mysql'],
        { consigne: 'Redémarrez le conteneur mysql-chambre.', commande: 'docker compose start mysql-chambre' },
        { toujours: true, si: (c) => !!c['panne'] },
      ),
      retourALaNormale('reconnexion du pool Hikari'),
    ],
  },
];
