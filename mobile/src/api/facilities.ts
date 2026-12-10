import { api } from './client';
import { ApiError } from './errors';
import type { Facility, FacilityAvailability, FacilityFilters, IsoDateTime, Uuid } from './types';

export async function getFacilities({ type, schoolId }: FacilityFilters = {}): Promise<Facility[]> {
  const facilities = await api<Facility[]>('/facilities', { query: { schoolId } });
  return type ? facilities.filter((f) => f.type === type) : facilities;
}

/** Backend nie ma GET /facilities/{id}, więc wybieramy obiekt z publicznej listy. */
export async function getFacility(id: Uuid): Promise<Facility> {
  const facility = (await getFacilities()).find((f) => f.id === id);
  if (!facility) throw new ApiError('FACILITY_NOT_FOUND', 'Nie znaleziono obiektu.', 404);
  return facility;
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
