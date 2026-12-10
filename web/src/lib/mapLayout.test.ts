import { describe, expect, it } from 'vitest';
import { facilityPosition, layoutFacilities } from './mapLayout';
import type { Facility, School } from '../types';

const school = (id: string, latitude: number | null, longitude: number | null): School => ({
  id, name: id, address: '', latitude, longitude,
});

const facility = (id: string, schoolId: string, latitude: number | null = null, longitude: number | null = null): Facility => ({
  id, schoolId, name: id, type: 'PITCH', description: null, capacity: null, latitude, longitude, isActive: true,
});

describe('facilityPosition', () => {
  it('używa własnych współrzędnych obiektu', () => {
    expect(facilityPosition(facility('f', 's', 51.1, 22.1), school('s', 51, 22))).toEqual({ lat: 51.1, lng: 22.1 });
  });

  it('bez własnych współrzędnych bierze położenie szkoły', () => {
    expect(facilityPosition(facility('f', 's'), school('s', 51, 22))).toEqual({ lat: 51, lng: 22 });
  });

  it('zwraca null, gdy ani obiekt, ani szkoła nie mają współrzędnych', () => {
    expect(facilityPosition(facility('f', 's'), school('s', null, null))).toBeNull();
    expect(facilityPosition(facility('f', 'brak'), undefined)).toBeNull();
  });
});

describe('layoutFacilities', () => {
  it('pojedynczy obiekt poza szkołą stoi dokładnie w swoim punkcie', () => {
    const [placed] = layoutFacilities([facility('f', 's', 51.2, 22.2)], [school('s', 51, 22)]);
    expect(placed.offset).toEqual([0, 0]);
  });

  it('obiekty w miejscu szkoły dostają różne przesunięcia, odsunięte od pinezki', () => {
    const placed = layoutFacilities(
      [facility('a', 's'), facility('b', 's'), facility('c', 's', 51.00001, 22.00001)],
      [school('s', 51, 22)],
    );
    expect(placed).toHaveLength(3);
    const offsets = placed.map((p) => p.offset.join(','));
    expect(new Set(offsets).size).toBe(3);
    for (const p of placed) expect(Math.hypot(p.offset[0], p.offset[1] + 22)).toBeGreaterThanOrEqual(30);
  });

  it('pomija obiekty bez żadnej lokalizacji', () => {
    expect(layoutFacilities([facility('f', 's')], [school('s', null, null)])).toEqual([]);
  });

  it('wiele obiektów skupia się wokół własnego punktu, gdy nie ma tam szkoły', () => {
    const placed = layoutFacilities(
      Array.from({ length: 8 }, (_, i) => facility(`f${i}`, 's', 51.3, 22.3)),
      [school('s', 51, 22)],
    );
    expect(new Set(placed.map((p) => p.offset.join(','))).size).toBe(8);
  });
});
