import type { FacilityType } from '@/api/types';

export const FACILITY_TYPE_LABELS: Record<FacilityType, string> = {
  PITCH: 'Boisko',
  POOL: 'Basen',
  GYM: 'Siłownia',
  COURT: 'Kort',
  OTHER: 'Inne',
};

export const FACILITY_TYPES = Object.keys(FACILITY_TYPE_LABELS) as FacilityType[];
