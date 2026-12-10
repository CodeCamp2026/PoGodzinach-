// MOCK — dostępność i rezerwacje bez backendu (MOBILE-3). Dane trzymane w pamięci do restartu aplikacji.
// Każdy dzień: AVAILABLE 15:00–21:00; pojutrze dodatkowo UNAVAILABLE 17:00–18:30.
// „Zajęte” (busy) = rezerwacje CONFIRMED użytkownika (seed + utworzone w aplikacji) + cudze z OTHERS_BUSY.
import { ApiError } from '../api/errors';
import type {
  AccessEventList,
  AccessTokenResponse,
  AvailabilitySlot,
  BusyInterval,
  CreateReservationRequest,
  FacilityAvailability,
  Reservation,
  Uuid,
} from '../api/types';
import { addDays, startOfDay, toLocalIso } from '../features/reservations/format';
import type { MockHandler } from './index';

// MOCK — nazwy obiektów zgodne z mockami MOBILE-2 (src/mocks/facilities.ts).
const FACILITY_NAMES: Record<string, string> = {
  '00000000-0000-0000-0000-000000000f01': 'Boisko Orlik',
  '00000000-0000-0000-0000-000000000f02': 'Sala gimnastyczna',
  '00000000-0000-0000-0000-000000000f03': 'Basen szkolny',
  '00000000-0000-0000-0000-000000000f04': 'Kort tenisowy',
  '00000000-0000-0000-0000-000000000f05': 'Boisko wielofunkcyjne',
  '00000000-0000-0000-0000-000000000f06': 'Ścianka wspinaczkowa',
};

// MOCK
function at(dayOffset: number, hour: number, minute = 0): Date {
  const day = addDays(startOfDay(new Date()), dayOffset);
  day.setHours(hour, minute);
  return day;
}

// MOCK
function randomId(): Uuid {
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${hex()}${hex()}-${hex()}-${hex()}-${hex()}-${hex()}${hex()}${hex()}`;
}

// MOCK
function mockReservation(
  facilityId: Uuid,
  start: Date,
  end: Date,
  type: 'INDIVIDUAL' | 'GROUP',
  participantsCount: number,
  status: Reservation['status'] = 'CONFIRMED',
): Reservation {
  return {
    id: randomId(),
    facilityId,
    facilityName: FACILITY_NAMES[facilityId] ?? 'Obiekt sportowy',
    type,
    startsAt: toLocalIso(start),
    endsAt: toLocalIso(end),
    participantsCount,
    price: '0.00',
    status,
    createdAt: toLocalIso(new Date()),
  };
}

// MOCK
const ORLIK = '00000000-0000-0000-0000-000000000f01';
const SALA = '00000000-0000-0000-0000-000000000f02';

// MOCK — rezerwacje zalogowanego użytkownika.
const reservations: Reservation[] = [
  mockReservation(ORLIK, at(1, 17), at(1, 18, 30), 'GROUP', 10),
  mockReservation(ORLIK, at(3, 19), at(3, 20), 'INDIVIDUAL', 1),
  mockReservation(SALA, at(2, 16), at(2, 17), 'INDIVIDUAL', 1),
  mockReservation(ORLIK, at(-2, 16), at(-2, 17), 'INDIVIDUAL', 1),
  mockReservation(SALA, at(-5, 18), at(-5, 19, 30), 'GROUP', 6, 'CANCELLED'),
];

// MOCK
function availabilityForDay(facilityId: Uuid, dayOffset: number): AvailabilitySlot[] {
  const slots: AvailabilitySlot[] = [
    {
      id: randomId(),
      startsAt: toLocalIso(at(dayOffset, 15)),
      endsAt: toLocalIso(at(dayOffset, 21)),
      status: 'AVAILABLE',
      note: null,
    },
  ];
  if (dayOffset === 2) {
    slots.push({
      id: randomId(),
      startsAt: toLocalIso(at(dayOffset, 17)),
      endsAt: toLocalIso(at(dayOffset, 18, 30)),
      status: 'UNAVAILABLE',
      note: 'Zawody szkolne',
    });
  }
  return slots;
}

// MOCK — dziś + 13 dni, przycięte do zakresu [from, to).
function availability(facilityId: Uuid, from: Date, to: Date): AvailabilitySlot[] {
  const result: AvailabilitySlot[] = [];
  for (let offset = 0; offset < 14; offset++) {
    for (const slot of availabilityForDay(facilityId, offset)) {
      if (new Date(slot.startsAt) < to && new Date(slot.endsAt) > from) result.push(slot);
    }
  }
  return result;
}

// MOCK — rezerwacje innych osób (bez danych osobowych).
const OTHERS_BUSY: { facilityId: Uuid; start: Date; end: Date }[] = [
  { facilityId: ORLIK, start: at(1, 19, 30), end: at(1, 21) },
  { facilityId: ORLIK, start: at(4, 16), end: at(4, 17) },
  { facilityId: SALA, start: at(1, 15), end: at(1, 16, 30) },
];

// MOCK — zajęte = potwierdzone rezerwacje kogokolwiek (cudze + użytkownika), przycięte do [from, to).
function busy(facilityId: Uuid, from: Date, to: Date): BusyInterval[] {
  const mine = reservations
    .filter((r) => r.facilityId === facilityId && r.status === 'CONFIRMED')
    .map((r) => ({ start: new Date(r.startsAt), end: new Date(r.endsAt) }));
  const others = OTHERS_BUSY.filter((b) => b.facilityId === facilityId);
  return [...mine, ...others]
    .filter((b) => overlaps(b.start, b.end, from, to))
    .map((b) => ({ startsAt: toLocalIso(b.start), endsAt: toLocalIso(b.end) }));
}

// MOCK
function findReservation(id: string): Reservation {
  const reservation = reservations.find((r) => r.id === id);
  if (!reservation) throw new ApiError('NOT_FOUND', 'Nie znaleziono rezerwacji.', 404);
  return reservation;
}

// MOCK
function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}

// MOCK — credentiale wydane przez POST /reservations/:id/access-token; czyta je mock /access/verify (MOBILE-4).
export const issuedCredentials = new Set<string>();

// MOCK
export const reservationHandlers: MockHandler[] = [
  {
    method: 'GET',
    path: '/facilities/:id/availability',
    handle: ({ params, query }): FacilityAvailability => {
      const from = new Date(query.from);
      const to = new Date(query.to);
      return { slots: availability(params.id, from, to), busy: busy(params.id, from, to) };
    },
  },
  {
    method: 'POST',
    path: '/reservations',
    handle: ({ body }) => {
      const data = body as CreateReservationRequest;
      const start = new Date(data.startsAt);
      const end = new Date(data.endsAt);
      if (end.getTime() - start.getTime() < 60 * 60 * 1000) {
        throw new ApiError('MIN_DURATION_NOT_MET', 'Minimalny czas rezerwacji to 60 minut.', 400);
      }
      const slots = availability(data.facilityId, start, end);
      const covered = slots.some(
        (s) => s.status === 'AVAILABLE' && new Date(s.startsAt) <= start && new Date(s.endsAt) >= end,
      );
      const blocked = slots.some((s) => s.status === 'UNAVAILABLE');
      if (!covered || blocked) throw new ApiError('SLOT_UNAVAILABLE', 'Wybrany termin jest niedostępny.', 409);
      if (busy(data.facilityId, start, end).length > 0) throw new ApiError('RESERVATION_CONFLICT', 'Ten termin został już zarezerwowany.', 409);
      const reservation = mockReservation(data.facilityId, start, end, data.type, data.participantsCount);
      reservations.push(reservation);
      return reservation;
    },
  },
  { method: 'GET', path: '/reservations/me', handle: () => [...reservations] },
  { method: 'GET', path: '/reservations/:id', handle: ({ params }) => findReservation(params.id) },
  {
    method: 'POST',
    path: '/reservations/:id/cancel',
    handle: ({ params }) => {
      const reservation = findReservation(params.id);
      if (reservation.status !== 'CONFIRMED' || new Date(reservation.startsAt) <= new Date()) {
        throw new ApiError('CANCELLATION_NOT_ALLOWED', 'Tej rezerwacji nie można już anulować.', 409);
      }
      reservation.status = 'CANCELLED';
      return reservation;
    },
  },
  {
    method: 'POST',
    path: '/reservations/:id/access-token',
    handle: ({ params }): AccessTokenResponse => {
      const reservation = findReservation(params.id);
      if (reservation.status !== 'CONFIRMED') {
        throw new ApiError('RESERVATION_NOT_ACTIVE', 'Rezerwacja nie jest aktywna.', 409);
      }
      const credential = `${randomId()}${randomId()}`.replace(/-/g, '');
      issuedCredentials.add(credential); // MOCK
      return {
        credential,
        validFrom: toLocalIso(new Date(new Date(reservation.startsAt).getTime() - 15 * 60 * 1000)),
        validUntil: reservation.endsAt,
      };
    },
  },
  {
    method: 'GET',
    path: '/access/my-history',
    handle: (): AccessEventList => ({ items: [] }), // MOCK — mock check-in nie zapisuje zdarzeń
  },
];
