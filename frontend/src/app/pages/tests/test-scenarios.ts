import { Component, WritableSignal, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../environments/environment';
import { Ctx, Etape, Reponse, Requete, SCENARIOS, Scenario, Service, messageDe } from './scenarios';

type Etat = 'attente' | 'encours' | 'ok' | 'ko' | 'saute';

interface Echange {
  methode: string;
  url: string;
  corps?: string;
  statut: number;
  ms: number;
  reponse: string;
}

interface Resultat {
  etat: Etat;
  message?: string;
  statut?: number;
  ms?: number;
  journal: Echange[];
}

interface Suivi {
  scenario: Scenario;
  resultats: WritableSignal<Resultat[]>;
  enCours: WritableSignal<boolean>;
  duree: WritableSignal<number | null>;
}

const vide = (): Resultat => ({ etat: 'attente', journal: [] });

@Component({
  selector: 'app-test-scenarios',
  imports: [FormsModule],
  templateUrl: './test-scenarios.html',
  styleUrl: './test-scenarios.scss',
})
export class TestScenarios {
  protected readonly cleApi = signal('');
  protected readonly toutEnCours = signal(false);

  protected readonly tousServices: Service[] = ['gateway', 'foyer', 'chambre', 'reservation', 'axon'];
  protected readonly libelles: Record<Service, string> = {
    gateway: 'Gateway',
    foyer: 'foyer-service',
    chambre: 'chambre-service',
    reservation: 'reservation-service',
    axon: 'Axon Server',
  };

  protected readonly suivis: Suivi[] = SCENARIOS.map((scenario) => ({
    scenario,
    resultats: signal(scenario.etapes.map(vide)),
    enCours: signal(false),
    duree: signal<number | null>(null),
  }));

  /** Bilan global : scénarios terminés, réussis, en échec */
  protected readonly bilan = computed(() => {
    let ok = 0;
    let ko = 0;
    for (const s of this.suivis) {
      const r = s.resultats();
      if (r.some((x) => x.etat === 'ko')) ko++;
      else if (r.every((x) => x.etat === 'ok')) ok++;
    }
    return { ok, ko, total: this.suivis.length };
  });

  protected etatScenario(s: Suivi): Etat {
    const r = s.resultats();
    if (s.enCours()) return 'encours';
    if (r.some((x) => x.etat === 'ko')) return 'ko';
    if (r.every((x) => x.etat === 'ok')) return 'ok';
    return 'attente';
  }

  protected progression(s: Suivi): number {
    const r = s.resultats();
    return Math.round((100 * r.filter((x) => x.etat === 'ok' || x.etat === 'ko' || x.etat === 'saute').length) / r.length);
  }

  protected methodeEtChemin(e: Etape): string {
    if (e.pause) return `pause ${e.pause / 1000} s`;
    if (e.executer) return 'plusieurs requêtes';
    // Aperçu sans contexte : les paramètres dynamiques s'affichent après l'exécution
    try {
      const req = e.requete!({});
      return `${e.repetitions ? e.repetitions + ' × ' : ''}${req.methode} ${req.chemin.split('?')[0].replace(/undefined/g, '{id}')}`;
    } catch {
      return '';
    }
  }

  protected async toutLancer(): Promise<void> {
    this.toutEnCours.set(true);
    for (const s of this.suivis) await this.lancer(s);
    this.toutEnCours.set(false);
  }

  protected async lancer(s: Suivi): Promise<void> {
    if (s.enCours()) return;
    const etapes = s.scenario.etapes;
    s.enCours.set(true);
    s.resultats.set(etapes.map(vide));
    const debut = performance.now();
    const ctx: Ctx = {};
    s.scenario.init?.(ctx);
    let echec = false;

    for (let i = 0; i < etapes.length; i++) {
      const etape = etapes[i];
      if (echec && !etape.toujours) {
        this.maj(s, i, { etat: 'saute', message: 'Non exécutée : une étape précédente a échoué', journal: [] });
        continue;
      }
      const journal: Echange[] = [];
      this.maj(s, i, { etat: 'encours', journal });
      const resultat = await this.executer(etape, ctx, journal);
      this.maj(s, i, resultat);
      if (resultat.etat === 'ko') echec = true;
    }
    s.duree.set(Math.round((performance.now() - debut) / 100) / 10);
    s.enCours.set(false);
  }

  private async executer(e: Etape, ctx: Ctx, journal: Echange[]): Promise<Resultat> {
    const appel = (req: Requete) => this.appel(req, journal);
    try {
      if (e.pause) {
        await new Promise((r) => setTimeout(r, e.pause));
        return { etat: 'ok', message: `Pause de ${e.pause / 1000} s`, journal };
      }
      if (e.executer) {
        return { etat: 'ok', message: await e.executer(ctx, appel), journal };
      }
      const req = e.requete!(ctx);
      if (e.repetitions) {
        const rs = await Promise.all(Array.from({ length: e.repetitions }, () => appel(req)));
        return { etat: 'ok', message: e.verifierTout!(rs, ctx), journal };
      }
      const r = await appel(req);
      if (e.attendu !== undefined && r.statut !== e.attendu) {
        const detail = r.statut === 0 ? 'service injoignable' : messageDe(r).slice(0, 160);
        return { etat: 'ko', statut: r.statut, ms: r.ms, message: `Attendu ${e.attendu}, reçu ${r.statut} : ${detail}`, journal };
      }
      return { etat: 'ok', statut: r.statut, ms: r.ms, message: e.verifier?.(r, ctx) ?? undefined, journal };
    } catch (err) {
      return { etat: 'ko', message: err instanceof Error ? err.message : String(err), journal };
    }
  }

  private async appel(req: Requete, journal: Echange[]): Promise<Reponse> {
    const url = `${environment.apiUrl}${req.chemin}`;
    const headers: Record<string, string> = {};
    const corps = req.corps === undefined ? undefined : JSON.stringify(req.corps);
    if (corps) headers['Content-Type'] = 'application/json';
    if (this.cleApi() && req.methode !== 'GET') headers['X-API-KEY'] = this.cleApi();

    const t0 = performance.now();
    let statut = 0;
    let texte = '';
    try {
      const res = await fetch(url, { method: req.methode, headers, body: corps });
      statut = res.status;
      texte = await res.text();
    } catch (err) {
      texte = `Erreur réseau : ${err}`;
    }
    const ms = Math.round(performance.now() - t0);
    let json: any = texte;
    try {
      json = texte ? JSON.parse(texte) : null;
    } catch {
      /* réponse texte (ex. id de réservation) */
    }
    journal.push({ methode: req.methode, url: req.chemin, corps, statut, ms, reponse: this.joli(json) });
    return { statut, ms, corps: json, texte };
  }

  private joli(v: unknown): string {
    if (v === null || v === '') return '(vide)';
    return typeof v === 'string' ? v : JSON.stringify(v, null, 2);
  }

  private maj(s: Suivi, i: number, r: Resultat): void {
    s.resultats.update((liste) => liste.map((x, j) => (j === i ? r : x)));
  }
}
