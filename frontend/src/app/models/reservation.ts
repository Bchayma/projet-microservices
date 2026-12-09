/** Miroir de ReservationReponse (reservation-service, modèle de lecture CQRS). */
export interface Reservation {
  /** "<idChambre>-<année>", ex. "1-2026" */
  id: string;
  idChambre: number;
  annee: number;
  capacite: number;
  cins: number[];
  /** true = il reste une place */
  estValide: boolean;
}
