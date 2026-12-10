import { api } from './client';
import type { AccessTokenResponse, CreateReservationRequest, Reservation, Uuid } from './types';

export function createReservation(data: CreateReservationRequest): Promise<Reservation> {
  return api<Reservation>('/reservations', { method: 'POST', body: data });
}

export function getMyReservations(): Promise<Reservation[]> {
  return api<Reservation[]>('/reservations/me');
}

export function getReservation(id: Uuid): Promise<Reservation> {
  return api<Reservation>(`/reservations/${encodeURIComponent(id)}`);
}

export function cancelReservation(id: Uuid): Promise<Reservation> {
  return api<Reservation>(`/reservations/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
}

/** Wydaje NOWY credential (QR/NFC); poprzedni przestaje działać. */
export function issueAccessToken(reservationId: Uuid): Promise<AccessTokenResponse> {
  return api<AccessTokenResponse>(`/reservations/${encodeURIComponent(reservationId)}/access-token`, {
    method: 'POST',
  });
}
