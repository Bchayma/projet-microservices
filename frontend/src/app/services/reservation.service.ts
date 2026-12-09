import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Reservation } from '../models/reservation';

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/api/reservations`;

  getAll(): Observable<Reservation[]> {
    return this.http.get<Reservation[]>(`${this.baseUrl}/getAll`);
  }

  /** Commande CQRS : affecte l'étudiant (cin) à la chambre. Renvoie l'id de la réservation. */
  ajouterReservation(idChambre: number, cin: number): Observable<string> {
    const params = new HttpParams().set('idChambre', idChambre).set('cinEtudiant', cin);
    return this.http.post(`${this.baseUrl}/commandes`, null, { params, responseType: 'text' });
  }

  /** Commande CQRS : retire l'étudiant de la réservation. */
  annulerReservation(idReservation: string, cin: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/commandes/${idReservation}/etudiants/${cin}`);
  }
}
