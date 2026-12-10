// Statystyki wykorzystania obiektów i okresy pulpitu (N-001).
// `computeUsageStats` to referencyjna definicja liczb z pulpitu — używa jej atrapa API;
// backend powinien liczyć tak samo (patrz typ UsageStats w types.ts).
import { addDays, toWarsawIso, warsawParts } from './time';
import type {
  AvailabilitySlot,
  Facility,
  FacilityUsage,
  Reservation,
  ReservationType,
  School,
  StatsBucket,
  UsageBucket,
  UsageStats,
} from '../types';

// --- okresy ---

export type PeriodKind = 'month' | 'year';

export interface Period {
  kind: PeriodKind;
  year: number;
  month: number; // 1–12; dla roku ignorowany
}

const pad = (n: number) => String(n).padStart(2, '0');

export function periodOf(date: string, kind: PeriodKind): Period {
  const [year, month] = date.split('-').map(Number);
  return { kind, year, month };
}

export function periodRange(p: Period): { from: string; to: string } {
  if (p.kind === 'year') return { from: `${p.year}-01-01`, to: `${p.year}-12-31` };
  const lastDay = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  return { from: `${p.year}-${pad(p.month)}-01`, to: `${p.year}-${pad(p.month)}-${pad(lastDay)}` };
}

export function shiftPeriod(p: Period, delta: number): Period {
  if (p.kind === 'year') return { ...p, year: p.year + delta };
  const index = p.year * 12 + (p.month - 1) + delta;
  return { ...p, year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export const MONTH_NAMES = [
  'styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec',
  'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień',
];
export const MONTH_SHORT = ['sty', 'lut', 'mar', 'kwi', 'maj', 'cze', 'lip', 'sie', 'wrz', 'paź', 'lis', 'gru'];

export function periodLabel(p: Period): string {
  if (p.kind === 'year') return String(p.year);
  const name = MONTH_NAMES[p.month - 1];
  return `${name[0].toUpperCase()}${name.slice(1)} ${p.year}`;
}

/** Klucze słupków wykresu dla całego okresu: dni miesiąca albo miesiące roku. */
export function bucketKeys(p: Period): string[] {
  if (p.kind === 'year') return Array.from({ length: 12 }, (_, i) => `${p.year}-${pad(i + 1)}`);
  const { from, to } = periodRange(p);
  const keys: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) keys.push(d);
  return keys;
}

export const bucketFor = (kind: PeriodKind): StatsBucket => (kind === 'year' ? 'month' : 'day');

/**
 * Zakres, dla którego pytamy o statystyki: bieżący okres liczymy tylko do dziś,
 * żeby przyszłe (jeszcze niezarezerwowane) godziny nie zaniżały wykorzystania.
 * Zwraca null dla okresu w całości w przyszłości.
 */
export function statsRange(p: Period, today: string): { from: string; to: string; partial: boolean } | null {
  const { from, to } = periodRange(p);
  if (from > today) return null;
  return to > today ? { from, to: today, partial: true } : { from, to, partial: false };
}

// --- liczenie ---

export const utilization = (reserved: number, available: number) => (available > 0 ? reserved / available : null);

type FacilitySlot = AvailabilitySlot & { facilityId: string };

interface Interval {
  start: number;
  end: number;
  bucket: string;
}

const COUNTED_STATUSES = new Set(['CONFIRMED', 'EXPIRED']);

export function computeUsageStats(input: {
  from: string;
  to: string;
  bucket: StatsBucket;
  facilities: Facility[];
  schools: School[];
  slots: FacilitySlot[];
  reservations: Reservation[];
}): UsageStats {
  const { from, to, bucket } = input;
  const startMs = Date.parse(toWarsawIso(from, '00:00'));
  const endMs = Date.parse(toWarsawIso(addDays(to, 1), '00:00'));
  const bucketKey = (ms: number) => {
    const date = warsawParts(new Date(ms).toISOString()).date;
    return bucket === 'day' ? date : date.slice(0, 7);
  };

  const schoolName = new Map(input.schools.map((s) => [s.id, s.name]));
  const rows = new Map<string, FacilityUsage>(
    input.facilities.map((f) => [
      f.id,
      {
        facilityId: f.id, facilityName: f.name, facilityType: f.type, isActive: f.isActive,
        schoolId: f.schoolId, schoolName: schoolName.get(f.schoolId) ?? '—',
        availableMinutes: 0, reservedMinutes: 0, reservations: 0,
      },
    ]),
  );
  const buckets = new Map<string, UsageBucket>();
  const addToBucket = (key: string, field: 'availableMinutes' | 'reservedMinutes', minutes: number) => {
    const b = buckets.get(key) ?? { key, availableMinutes: 0, reservedMinutes: 0 };
    b[field] += minutes;
    buckets.set(key, b);
  };

  // Udostępnione godziny: przedziały AVAILABLE przycięte do okresu.
  const intervals = new Map<string, Interval[]>();
  for (const slot of input.slots) {
    const row = rows.get(slot.facilityId);
    if (!row || slot.status !== 'AVAILABLE') continue;
    const start = Math.max(Date.parse(slot.startsAt), startMs);
    const end = Math.min(Date.parse(slot.endsAt), endMs);
    if (end <= start) continue;
    const minutes = (end - start) / 60000;
    const key = bucketKey(start);
    row.availableMinutes += minutes;
    addToBucket(key, 'availableMinutes', minutes);
    const list = intervals.get(slot.facilityId) ?? [];
    list.push({ start, end, bucket: key });
    intervals.set(slot.facilityId, list);
  }
  for (const list of intervals.values()) list.sort((a, b) => a.start - b.start);

  const totals = { availableMinutes: 0, reservedMinutes: 0, reservations: 0, participants: 0, cancelled: 0 };
  const byType: Record<ReservationType, number> = { INDIVIDUAL: 0, GROUP: 0, COMPANY: 0 };

  for (const r of input.reservations) {
    const row = rows.get(r.facilityId);
    const rStart = Date.parse(r.startsAt);
    if (!row || rStart < startMs || rStart >= endMs) continue;
    if (!COUNTED_STATUSES.has(r.status)) {
      totals.cancelled++;
      continue;
    }
    totals.reservations++;
    totals.participants += r.participantsCount;
    byType[r.type]++;
    row.reservations++;

    // Zarezerwowane minuty liczymy tylko w części pokrytej przez AVAILABLE.
    const list = intervals.get(r.facilityId) ?? [];
    const rEnd = Date.parse(r.endsAt);
    for (let i = firstEndingAfter(list, rStart); i < list.length && list[i].start < rEnd; i++) {
      const minutes = (Math.min(rEnd, list[i].end) - Math.max(rStart, list[i].start)) / 60000;
      if (minutes <= 0) continue;
      row.reservedMinutes += minutes;
      addToBucket(list[i].bucket, 'reservedMinutes', minutes);
    }
  }

  const facilities = [...rows.values()];
  for (const f of facilities) {
    totals.availableMinutes += f.availableMinutes;
    totals.reservedMinutes += f.reservedMinutes;
  }

  return {
    from, to, bucket, totals, byType, facilities,
    buckets: [...buckets.values()].sort((a, b) => a.key.localeCompare(b.key)),
  };
}

// Wyszukiwanie binarne: pierwszy przedział kończący się po `ms` (lista posortowana i rozłączna).
function firstEndingAfter(list: Interval[], ms: number): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].end <= ms) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
