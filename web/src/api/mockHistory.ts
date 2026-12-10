// Historia dla atrapy API: dostępność i rezerwacje od początku zeszłego roku, żeby pulpit
// statystyk miał co pokazać. Deterministyczna (stałe ziarno) — po odświeżeniu te same liczby.
import { addDays, fromMinutes, isoWeekday, toMinutes, warsawOffset } from '../lib/time';
import type { AvailabilitySlot, Facility, FacilityType, Reservation, ReservationType } from '../types';

type FacilitySlot = AvailabilitySlot & { facilityId: string };
type MockReservation = Reservation & { seriesId: string | null };

// Okna udostępniania (ręcznie ustawiane przez dyrektora — tu tylko przykład).
function windowsFor(type: FacilityType, weekday: number): [string, string][] {
  if (weekday === 6) return [['09:00', '14:00'], ['15:00', '20:00']];
  if (weekday === 7) return [['10:00', '18:00']];
  return [[type === 'POOL' ? '16:00' : '15:00', '21:00']];
}

// Popyt w miesiącach styczeń–grudzień: obiekty zewnętrzne latem, hale i baseny zimą.
const OUTDOOR_SEASON = [0.25, 0.3, 0.5, 0.75, 0.95, 1, 0.9, 0.85, 0.9, 0.7, 0.4, 0.25];
const INDOOR_SEASON = [1, 0.95, 0.85, 0.7, 0.55, 0.45, 0.35, 0.4, 0.75, 0.9, 1, 0.95];
const INDOOR: FacilityType[] = ['GYM', 'POOL'];

const OWNERS = ['Anna Nowak', 'Tomasz Zieliński', 'Katarzyna Wójcik', 'Michał Lewandowski', 'Ewa Kamińska', 'Paweł Dąbrowski', 'Magdalena Kaczmarek', 'Krzysztof Mazur'];
const COMPANIES = ['Firma ABC sp. z o.o.', 'Lubelskie Biuro Projektowe', 'Klub Biegacza „Start”', 'TechSoft S.A.'];
const LENGTHS = [60, 60, 90, 120];

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateHistory({
  facilities,
  today,
  skip,
}: {
  facilities: Facility[];
  today: string;
  /** Dni obiektu z ręcznie ustawionymi danymi testowymi — nie nadpisujemy ich. */
  skip: (facilityId: string, date: string) => boolean;
}): { slots: FacilitySlot[]; reservations: MockReservation[] } {
  const rand = mulberry32(2026);
  const pick = <T,>(items: T[]) => items[Math.floor(rand() * items.length)];
  const slots: FacilitySlot[] = [];
  const reservations: MockReservation[] = [];

  // Godziny 9–21 nie trafiają na nocną zmianę czasu, więc offset z południa wystarcza (i jest szybszy).
  const offsets = new Map<string, string>();
  const iso = (date: string, time: string) => {
    if (!offsets.has(date)) offsets.set(date, warsawOffset(date, '12:00'));
    return `${date}T${time}:00${offsets.get(date)}`;
  };

  const from = `${Number(today.slice(0, 4)) - 1}-01-01`;
  const lastSlotDay = addDays(today, 13);
  const lastReservationDay = addDays(today, 6);
  let n = 0;

  for (let date = from; date <= lastSlotDay; date = addDays(date, 1)) {
    const weekday = isoWeekday(date);
    const month = Number(date.slice(5, 7));
    for (const f of facilities) {
      if (skip(f.id, date) || rand() < 0.04) continue; // ~4% dni bez udostępnienia (zawody, remont)
      const popularity = 0.7 + ((f.id.charCodeAt(f.id.length - 1) * 37) % 70) / 100;
      const season = (INDOOR.includes(f.type) ? INDOOR_SEASON : OUTDOOR_SEASON)[month - 1];
      const p = 0.2 * season * popularity * (weekday >= 6 ? 1.25 : 1) * (date >= today ? 0.5 : 1);

      for (const [ws, we] of windowsFor(f.type, weekday)) {
        slots.push({ id: `h-a-${n++}`, facilityId: f.id, startsAt: iso(date, ws), endsAt: iso(date, we), status: 'AVAILABLE' });
        if (date > lastReservationDay) continue;

        const end = toMinutes(we);
        for (let t = toMinutes(ws); t + 60 <= end; ) {
          if (rand() >= p) {
            t += 30;
            continue;
          }
          const length = Math.min(pick(LENGTHS), end - t);
          const roll = rand();
          const type: ReservationType = roll < 0.5 ? 'INDIVIDUAL' : roll < 0.9 ? 'GROUP' : 'COMPANY';
          const maxGroup = Math.max(4, f.capacity ?? 16);
          reservations.push({
            id: `h-r-${n++}`, facilityId: f.id, facilityName: f.name, type,
            startsAt: iso(date, fromMinutes(t)), endsAt: iso(date, fromMinutes(t + length)),
            participantsCount: type === 'INDIVIDUAL' ? 1 : Math.min(maxGroup, 4 + Math.floor(rand() * 12)),
            price: '0.00',
            status: date < today && rand() < 0.07 ? 'CANCELLED' : 'CONFIRMED',
            ownerName: type === 'COMPANY' ? null : pick(OWNERS),
            companyName: type === 'COMPANY' ? pick(COMPANIES) : null,
            seriesId: null,
          });
          t += length;
        }
      }
    }
  }
  return { slots, reservations };
}
