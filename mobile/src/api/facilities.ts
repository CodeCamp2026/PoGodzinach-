import { api } from './client';
import type { AvailabilitySlot, Facility, FacilityFilters, IsoDateTime, Uuid } from './types';

export function getFacilities(filters: FacilityFilters = {}): Promise<Facility[]> {
  return api<Facility[]>('/facilities', { query: filters });
}

export function getFacility(id: Uuid): Promise<Facility> {
  return api<Facility>(`/facilities/${encodeURIComponent(id)}`);
}

/** Przedziały AVAILABLE/UNAVAILABLE w zakresie [from, to). Brak przedziału = zamknięte. */
export function getAvailability(facilityId: Uuid, from: IsoDateTime, to: IsoDateTime): Promise<AvailabilitySlot[]> {
  return api<AvailabilitySlot[]>(`/facilities/${encodeURIComponent(facilityId)}/availability`, {
    query: { from, to },
  });
}
