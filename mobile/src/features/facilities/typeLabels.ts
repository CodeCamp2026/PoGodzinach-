import type { FacilityType } from '@/api/types';

export const FACILITY_TYPE_LABELS: Record<FacilityType, string> = {
  PITCH: 'Boisko',
  POOL: 'Basen',
  GYM: 'Siłownia',
  COURT: 'Kort',
  OTHER: 'Inne',
};

/** Etykiety chipów filtra (liczba mnoga, jak w projekcie). */
export const FACILITY_TYPE_FILTER_LABELS: Record<FacilityType, string> = {
  PITCH: 'Boiska',
  POOL: 'Baseny',
  GYM: 'Siłownie',
  COURT: 'Korty',
  OTHER: 'Inne',
};

export const FACILITY_TYPES = Object.keys(FACILITY_TYPE_LABELS) as FacilityType[];

/** Etykieta typu; nieznany typ z backendu → „Inne”. */
export function facilityTypeLabel(type: string): string {
  return FACILITY_TYPE_LABELS[type as FacilityType] ?? FACILITY_TYPE_LABELS.OTHER;
}

/** „1 obiekt”, „2 obiekty”, „5 obiektów”. */
export function facilitiesCount(count: number): string {
  const lastTwo = count % 100;
  const last = count % 10;
  if (count === 1) return '1 obiekt';
  if (last >= 2 && last <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} obiekty`;
  return `${count} obiektów`;
}
