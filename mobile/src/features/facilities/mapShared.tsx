import type { OsmMarker, OsmView } from './osmMapHtml';

/** Środek Lublina — start mapy, gdy brak obiektów ze współrzędnymi. */
export const LUBLIN_CENTER = { lat: 51.2465, lng: 22.5684 };

type WithCoords = { latitude: number | null; longitude: number | null };

/** Współrzędne obiektu, jeśli backend je ma (latitude/longitude są opcjonalne). */
export function facilityLatLng(facility: WithCoords): { lat: number; lng: number } | null {
  return facility.latitude == null || facility.longitude == null ? null : { lat: facility.latitude, lng: facility.longitude };
}

/** Pinezki dla obiektów ze współrzędnymi; obiekty bez nich są tylko na liście. */
export function facilityMarkers(facilities: (WithCoords & { id: string; type: string })[]): OsmMarker[] {
  return facilities.flatMap((f) => {
    const p = facilityLatLng(f);
    return p ? [{ id: f.id, type: f.type, ...p }] : [];
  });
}

/**
 * Początkowy widok mapy: wszystkie obiekty ze współrzędnymi w kadrze.
 * Brak obiektów → Lublin; jeden obiekt → zbliżenie na niego.
 */
export function initialMapView(facilities: WithCoords[]): OsmView {
  const points = facilities.map(facilityLatLng).filter((p) => p !== null);
  if (points.length === 0) return { center: LUBLIN_CENTER, zoom: 12 };
  if (points.length === 1) return { center: points[0], zoom: 15 };
  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  return {
    bounds: { south: Math.min(...lats), west: Math.min(...lngs), north: Math.max(...lats), east: Math.max(...lngs) },
    // Miejsce na chipy u góry i kartę obiektu na dole.
    padding: { top: 90, bottom: 220, left: 50, right: 50 },
  };
}
