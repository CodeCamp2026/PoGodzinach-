import { api } from './client';
import type { Facility, FacilityAvailability, FacilityFilters, IsoDateTime, Uuid } from './types';

export function getFacilities(filters: FacilityFilters = {}): Promise<Facility[]> {
  return api<Facility[]>('/facilities', { query: filters });
}

export function getFacility(id: Uuid): Promise<Facility> {
  return api<Facility>(`/facilities/${encodeURIComponent(id)}`);
}

/**
 * Dostępność w zakresie [from, to): `slots` = przedziały AVAILABLE/UNAVAILABLE (brak przedziału = zamknięte),
 * `busy` = przedziały zajęte przez potwierdzone rezerwacje.
 */
export function getAvailability(facilityId: Uuid, from: IsoDateTime, to: IsoDateTime): Promise<FacilityAvailability> {
  return api<FacilityAvailability>(`/facilities/${encodeURIComponent(facilityId)}/availability`, {
    query: { from, to },
  });
}
