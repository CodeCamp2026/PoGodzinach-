// Rozmieszczenie znaczników obiektów na mapie MOSiR.
// Obiekt bez własnych współrzędnych stoi w miejscu szkoły (jak w formularzu: „domyślnie jak szkoła”).
// Kilka obiektów w tym samym punkcie rozkładamy wachlarzem wokół niego (przesunięcie w pikselach),
// żeby żaden nie zasłaniał innego ani pinezki szkoły.
import type { Facility, School } from '../types';

export interface LngLat {
  lng: number;
  lat: number;
}

export interface PlacedFacility extends LngLat {
  facility: Facility;
  /** Przesunięcie znacznika w pikselach [x, y]; y rośnie w dół. */
  offset: [number, number];
}

/** Środek główki pinezki szkoły względem jej czubka (px). */
export const SCHOOL_PIN_HEAD: [number, number] = [0, -22];

const SCHOOL_RING_RADIUS = 36;
const CLUSTER_RING_RADIUS = 22;
const MARKER_SPACING = 30;

// ~11 m — punkty bliżej siebie traktujemy jako to samo miejsce.
const pointKey = (p: LngLat) => `${p.lng.toFixed(4)},${p.lat.toFixed(4)}`;

export function schoolPosition(school: School): LngLat | null {
  return school.latitude !== null && school.longitude !== null ? { lng: school.longitude, lat: school.latitude } : null;
}

export function facilityPosition(facility: Facility, school: School | undefined): LngLat | null {
  if (facility.latitude !== null && facility.longitude !== null) {
    return { lng: facility.longitude, lat: facility.latitude };
  }
  return school ? schoolPosition(school) : null;
}

// Pierwsze znaczniki idą łukiem od prawej-górnej strony; przy ≥ 6 obiektach tworzą pełny okrąg.
function ringOffsets(count: number, center: [number, number], minRadius: number): [number, number][] {
  if (count === 1 && center[0] === 0 && center[1] === 0) return [[0, 0]];
  const step = (2 * Math.PI) / Math.max(count, 6);
  const radius = Math.max(minRadius, (count * MARKER_SPACING) / (2 * Math.PI));
  return Array.from({ length: count }, (_, i) => {
    const angle = -Math.PI / 3 + i * step;
    return [Math.round(center[0] + radius * Math.cos(angle)), Math.round(center[1] + radius * Math.sin(angle))];
  });
}

export function layoutFacilities(facilities: Facility[], schools: School[]): PlacedFacility[] {
  const schoolById = new Map(schools.map((s) => [s.id, s]));
  const schoolPoints = new Set(schools.map(schoolPosition).filter((p): p is LngLat => p !== null).map(pointKey));

  const groups = new Map<string, { position: LngLat; items: Facility[] }>();
  for (const facility of facilities) {
    const position = facilityPosition(facility, schoolById.get(facility.schoolId));
    if (!position) continue;
    const key = pointKey(position);
    const group = groups.get(key) ?? { position, items: [] };
    group.items.push(facility);
    groups.set(key, group);
  }

  return [...groups.entries()].flatMap(([key, { position, items }]) => {
    const offsets = schoolPoints.has(key)
      ? ringOffsets(items.length, SCHOOL_PIN_HEAD, SCHOOL_RING_RADIUS)
      : ringOffsets(items.length, [0, 0], CLUSTER_RING_RADIUS);
    return items.map((facility, i) => ({ facility, ...position, offset: offsets[i] }));
  });
}
