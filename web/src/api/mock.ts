// Atrapa backendu w pamięci przeglądarki — tylko do pracy przed gotowym API (VITE_USE_MOCKS).
// Odwzorowuje ścieżki z ARCHITECTURE.md §8, żeby przełączenie na prawdziwe API nie zmieniało ekranów.
// Dane znikają po odświeżeniu strony. Konta testowe: patrz MOCK_ACCOUNTS.
import { ApiError } from './errors';
import { generateHistory } from './mockHistory';
import { computeUsageStats } from '../lib/usageStats';
import {
  addDays,
  isoWeekday,
  todayInWarsaw,
  toWarsawIso,
  validateTimeRange,
} from '../lib/time';
import type {
  AvailabilitySlot,
  CompanySeries,
  CompanySeriesInput,
  CurrentUser,
  Facility,
  Member,
  Reservation,
  Role,
  School,
} from '../types';

export const MOCK_PASSWORD = 'demo1234';
export const MOCK_ACCOUNTS = [
  { email: 'mosir@demo.pl', label: 'MOSiR' },
  { email: 'dyrektor@demo.pl', label: 'Dyrektor' },
];

interface MockUser extends CurrentUser {
  password: string;
}

interface MockReservation extends Reservation {
  seriesId: string | null;
}

const today = todayInWarsaw();
const tomorrow = addDays(today, 1);

const users: MockUser[] = [
  { id: 'u-mosir', email: 'mosir@demo.pl', firstName: 'Marta', lastName: 'Admin', role: 'MOSIR_ADMIN', schoolId: null, password: MOCK_PASSWORD },
  { id: 'u-dyr', email: 'dyrektor@demo.pl', firstName: 'Jan', lastName: 'Kowalski', role: 'SCHOOL_DIRECTOR', schoolId: 's-1', password: MOCK_PASSWORD },
  { id: 'u-op', email: 'operator@demo.pl', firstName: 'Piotr', lastName: 'Wiśniewski', role: 'SCHOOL_OPERATOR', schoolId: 's-1', password: MOCK_PASSWORD },
  { id: 'u-anna', email: 'anna@demo.pl', firstName: 'Anna', lastName: 'Nowak', role: 'USER', schoolId: null, password: MOCK_PASSWORD },
];

const schools: School[] = [
  { id: 's-1', name: 'Szkoła Podstawowa nr 10', address: 'ul. Przykładowa 10, Lublin', latitude: 51.246, longitude: 22.568 },
  { id: 's-2', name: 'III Liceum Ogólnokształcące', address: 'ul. Szkolna 3, Lublin', latitude: 51.25, longitude: 22.57 },
  { id: 's-3', name: 'Zespół Szkół Sportowych', address: 'ul. Sportowa 5, Lublin', latitude: 51.2357, longitude: 22.5153 },
  { id: 's-4', name: 'Szkoła Podstawowa nr 24', address: 'ul. Zielona 24, Lublin', latitude: 51.2205, longitude: 22.59 },
  { id: 's-5', name: 'Technikum nr 2', address: 'ul. Nowa 2, Lublin', latitude: null, longitude: null },
];

const memberships: { schoolId: string; userId: string; role: 'DIRECTOR' | 'OPERATOR' }[] = [
  { schoolId: 's-1', userId: 'u-dyr', role: 'DIRECTOR' },
  { schoolId: 's-1', userId: 'u-op', role: 'OPERATOR' },
];

const facilities: Facility[] = [
  { id: 'f-1', schoolId: 's-1', name: 'Boisko Orlik', type: 'PITCH', description: 'Boisko wielofunkcyjne', capacity: 20, latitude: 51.246, longitude: 22.568, isActive: true },
  { id: 'f-2', schoolId: 's-1', name: 'Sala gimnastyczna', type: 'GYM', description: null, capacity: 30, latitude: 51.246, longitude: 22.568, isActive: true },
  { id: 'f-3', schoolId: 's-2', name: 'Basen', type: 'POOL', description: '25 m, 4 tory', capacity: 16, latitude: 51.25, longitude: 22.57, isActive: true },
  { id: 'f-4', schoolId: 's-3', name: 'Hala sportowa', type: 'GYM', description: 'Hala z trybunami', capacity: 60, latitude: null, longitude: null, isActive: true },
  { id: 'f-5', schoolId: 's-3', name: 'Korty tenisowe', type: 'COURT', description: '2 korty ziemne', capacity: 8, latitude: 51.2368, longitude: 22.5176, isActive: true },
  { id: 'f-6', schoolId: 's-3', name: 'Stadion lekkoatletyczny', type: 'OTHER', description: 'Bieżnia 400 m', capacity: 40, latitude: 51.2343, longitude: 22.5128, isActive: true },
  { id: 'f-7', schoolId: 's-4', name: 'Boisko piłkarskie', type: 'PITCH', description: null, capacity: 22, latitude: null, longitude: null, isActive: true },
  { id: 'f-8', schoolId: 's-4', name: 'Boisko do koszykówki', type: 'COURT', description: null, capacity: 10, latitude: null, longitude: null, isActive: true },
];

const slots: (AvailabilitySlot & { facilityId: string })[] = [today, tomorrow].flatMap((date) => [
  { id: `a-${date}-1`, facilityId: 'f-1', startsAt: toWarsawIso(date, '14:00'), endsAt: toWarsawIso(date, '18:00'), status: 'AVAILABLE' as const },
  { id: `a-${date}-2`, facilityId: 'f-1', startsAt: toWarsawIso(date, '18:00'), endsAt: toWarsawIso(date, '19:00'), status: 'UNAVAILABLE' as const, note: 'Trening szkolny' },
  { id: `a-${date}-3`, facilityId: 'f-1', startsAt: toWarsawIso(date, '19:00'), endsAt: toWarsawIso(date, '21:00'), status: 'AVAILABLE' as const },
]);

const reservations: MockReservation[] = [
  { id: 'r-1', facilityId: 'f-1', facilityName: 'Boisko Orlik', type: 'INDIVIDUAL', startsAt: toWarsawIso(today, '16:00'), endsAt: toWarsawIso(today, '17:00'), participantsCount: 1, price: '0.00', status: 'CONFIRMED', ownerName: 'Anna Nowak', companyName: null, seriesId: null },
  { id: 'r-2', facilityId: 'f-1', facilityName: 'Boisko Orlik', type: 'GROUP', startsAt: toWarsawIso(tomorrow, '19:00'), endsAt: toWarsawIso(tomorrow, '20:30'), participantsCount: 8, price: '0.00', status: 'CONFIRMED', ownerName: 'Tomasz Zieliński', companyName: null, seriesId: null },
];

// Historia do pulpitu statystyk. Dla Boiska Orlik dziś i jutro zostają ręczne dane powyżej.
const history = generateHistory({
  facilities,
  today,
  skip: (facilityId, date) => facilityId === 'f-1' && (date === today || date === tomorrow),
});
slots.push(...history.slots);
reservations.push(...history.reservations);

const series: CompanySeries[] = [];
const activationTokens = new Map<string, { schoolId: string; expiresAt: string }>();

let nextId = 1;
const newId = (prefix: string) => `${prefix}-new-${nextId++}`;

// --- pomocnicze ---

const fail = (status: number, code: string, message: string, extra: Record<string, unknown> = {}): never => {
  throw new ApiError(status, code, message, { code, message, ...extra });
};

function requireRole(user: MockUser | null, roles: Role[]): MockUser {
  if (!user) return fail(401, 'UNAUTHORIZED', 'Zaloguj się ponownie.');
  if (!roles.includes(user.role)) return fail(403, 'FORBIDDEN', 'Brak uprawnień.');
  return user;
}

function requireSchoolAccess(user: MockUser | null, schoolId: string): MockUser {
  const u = requireRole(user, ['MOSIR_ADMIN', 'SCHOOL_DIRECTOR']);
  if (u.role === 'SCHOOL_DIRECTOR' && u.schoolId !== schoolId) fail(403, 'FORBIDDEN', 'Brak uprawnień do tej placówki.');
  return u;
}

function findFacility(id: string): Facility {
  return facilities.find((f) => f.id === id) ?? fail(404, 'FACILITY_NOT_FOUND', 'Nie znaleziono obiektu.');
}

const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd);

function usageStats(scope: Facility[], query: URLSearchParams) {
  const from = query.get('from');
  const to = query.get('to');
  if (!from || !to || from > to) return fail(400, 'INVALID_RANGE', 'Podaj poprawny zakres dat.');
  return computeUsageStats({
    from, to, bucket: query.get('bucket') === 'month' ? 'month' : 'day',
    facilities: scope, schools, slots, reservations,
  });
}

const publicReservation = ({ seriesId: _seriesId, ...r }: MockReservation): Reservation => r;

function randomToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

// --- trasy ---

type Body = Record<string, any>;
type Handler = (params: string[], body: Body, user: MockUser | null, query: URLSearchParams) => unknown;

const routes: [string, RegExp, Handler][] = [
  // Auth
  ['POST', /^\/auth\/login$/, (_p, body) => {
    const user = users.find((u) => u.email === body.email && u.password === body.password);
    if (!user) fail(401, 'INVALID_CREDENTIALS', 'Nieprawidłowy email lub hasło.');
    return { accessToken: `mock-${user!.id}` };
  }],
  ['POST', /^\/auth\/logout$/, () => undefined],
  ['GET', /^\/auth\/me$/, (_p, _b, user) => {
    const { password: _password, ...me } = requireRole(user, ['MOSIR_ADMIN', 'SCHOOL_DIRECTOR', 'SCHOOL_OPERATOR', 'USER']);
    return me;
  }],
  ['POST', /^\/auth\/activate-director$/, (_p, body) => {
    const entry = activationTokens.get(body.activationToken);
    if (!entry) return fail(400, 'ACTIVATION_TOKEN_INVALID', 'Token aktywacyjny jest nieprawidłowy.');
    if (new Date(entry.expiresAt) < new Date()) return fail(400, 'ACTIVATION_TOKEN_EXPIRED', 'Token aktywacyjny wygasł.');
    if (users.some((u) => u.email === body.email)) return fail(409, 'EMAIL_TAKEN', 'Konto z tym adresem email już istnieje.');
    const user: MockUser = {
      id: newId('u'), email: body.email, password: body.password, firstName: body.firstName,
      lastName: body.lastName, role: 'SCHOOL_DIRECTOR', schoolId: entry.schoolId,
    };
    users.push(user);
    memberships.push({ schoolId: entry.schoolId, userId: user.id, role: 'DIRECTOR' });
    activationTokens.delete(body.activationToken);
    return undefined;
  }],

  // MOSiR — placówki
  ['GET', /^\/admin\/schools$/, (_p, _b, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    return schools;
  }],
  ['GET', /^\/admin\/schools\/([^/]+)$/, ([id], _b, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    return schools.find((s) => s.id === id) ?? fail(404, 'SCHOOL_NOT_FOUND', 'Nie znaleziono placówki.');
  }],
  ['POST', /^\/admin\/schools$/, (_p, body, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    const school: School = { id: newId('s'), name: body.name, address: body.address, latitude: body.latitude, longitude: body.longitude };
    schools.push(school);
    return school;
  }],
  ['PATCH', /^\/admin\/schools\/([^/]+)$/, ([id], body, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    const school = schools.find((s) => s.id === id) ?? fail(404, 'SCHOOL_NOT_FOUND', 'Nie znaleziono placówki.');
    Object.assign(school, body);
    return school;
  }],
  ['POST', /^\/admin\/schools\/([^/]+)\/activation-token$/, ([id], _b, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    if (!schools.some((s) => s.id === id)) fail(404, 'SCHOOL_NOT_FOUND', 'Nie znaleziono placówki.');
    const activationToken = randomToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
    activationTokens.set(activationToken, { schoolId: id, expiresAt });
    return { activationToken, expiresAt };
  }],

  // MOSiR — obiekty
  ['GET', /^\/admin\/facilities$/, (_p, _b, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    return facilities;
  }],
  ['POST', /^\/admin\/schools\/([^/]+)\/facilities$/, ([schoolId], body, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    if (!schools.some((s) => s.id === schoolId)) fail(404, 'SCHOOL_NOT_FOUND', 'Nie znaleziono placówki.');
    const facility: Facility = { id: newId('f'), schoolId, isActive: true, ...body } as Facility;
    facilities.push(facility);
    return facility;
  }],
  ['PATCH', /^\/admin\/facilities\/([^/]+)$/, ([id], body, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    const facility = findFacility(id);
    Object.assign(facility, body);
    return facility;
  }],
  ['DELETE', /^\/admin\/facilities\/([^/]+)$/, ([id], _b, user) => {
    requireRole(user, ['MOSIR_ADMIN']);
    findFacility(id).isActive = false;
    return undefined;
  }],

  // Szkoła — obiekty i pracownicy
  ['GET', /^\/schools\/([^/]+)\/facilities$/, ([schoolId], _b, user) => {
    requireSchoolAccess(user, schoolId);
    return facilities.filter((f) => f.schoolId === schoolId);
  }],
  ['GET', /^\/schools\/([^/]+)\/members$/, ([schoolId], _b, user) => {
    requireSchoolAccess(user, schoolId);
    return memberships
      .filter((m) => m.schoolId === schoolId)
      .map((m): Member => {
        const u = users.find((x) => x.id === m.userId)!;
        return { userId: u.id, email: u.email, firstName: u.firstName, lastName: u.lastName, role: m.role };
      });
  }],
  ['POST', /^\/schools\/([^/]+)\/members$/, ([schoolId], body, user) => {
    requireSchoolAccess(user, schoolId);
    const target = users.find((u) => u.email === body.email);
    if (!target) return fail(404, 'USER_NOT_FOUND', 'Nie znaleziono konta z tym adresem email.');
    if (memberships.some((m) => m.userId === target.id)) return fail(409, 'ALREADY_MEMBER', 'Ta osoba ma już rolę w placówce.');
    memberships.push({ schoolId, userId: target.id, role: 'OPERATOR' });
    target.role = 'SCHOOL_OPERATOR';
    target.schoolId = schoolId;
    return { userId: target.id, email: target.email, firstName: target.firstName, lastName: target.lastName, role: 'OPERATOR' };
  }],
  ['DELETE', /^\/schools\/([^/]+)\/members\/([^/]+)$/, ([schoolId, userId], _b, user) => {
    requireSchoolAccess(user, schoolId);
    const index = memberships.findIndex((m) => m.schoolId === schoolId && m.userId === userId && m.role === 'OPERATOR');
    if (index < 0) return fail(404, 'MEMBER_NOT_FOUND', 'Nie znaleziono operatora w tej placówce.');
    memberships.splice(index, 1);
    const target = users.find((u) => u.id === userId)!;
    target.role = 'USER';
    target.schoolId = null;
    return undefined;
  }],

  // Dostępność
  ['GET', /^\/facilities\/([^/]+)\/availability$/, ([facilityId], _b, _u, query) => {
    findFacility(facilityId);
    const from = query.get('from') ?? '1970-01-01T00:00:00Z';
    const to = query.get('to') ?? '9999-01-01T00:00:00Z';
    return {
      slots: slots
        .filter((s) => s.facilityId === facilityId && overlaps(s.startsAt, s.endsAt, from, to))
        .map(({ facilityId: _f, ...s }) => s),
    };
  }],
  ['PUT', /^\/schools\/([^/]+)\/facilities\/([^/]+)\/availability$/, ([schoolId, facilityId], body, user) => {
    requireSchoolAccess(user, schoolId);
    const facility = findFacility(facilityId);
    if (facility.schoolId !== schoolId) fail(403, 'FORBIDDEN', 'Obiekt nie należy do tej placówki.');
    for (let i = slots.length - 1; i >= 0; i--) {
      if (slots[i].facilityId === facilityId && overlaps(slots[i].startsAt, slots[i].endsAt, body.from, body.to)) {
        slots.splice(i, 1);
      }
    }
    for (const s of body.slots as AvailabilitySlot[]) {
      slots.push({ ...s, id: newId('a'), facilityId });
    }
    return { slots: body.slots };
  }],

  // Rezerwacje
  ['GET', /^\/schools\/([^/]+)\/reservations$/, ([schoolId], _b, user, query) => {
    requireSchoolAccess(user, schoolId);
    const facilityIds = facilities.filter((f) => f.schoolId === schoolId).map((f) => f.id);
    const from = query.get('from');
    const to = query.get('to');
    return reservations
      .filter((r) => facilityIds.includes(r.facilityId))
      .filter((r) => !query.get('facilityId') || r.facilityId === query.get('facilityId'))
      .filter((r) => !from || !to || overlaps(r.startsAt, r.endsAt, from, to))
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .map(publicReservation);
  }],
  ['POST', /^\/reservations\/([^/]+)\/cancel$/, ([id], _b, user) => {
    const reservation = reservations.find((r) => r.id === id) ?? fail(404, 'RESERVATION_NOT_FOUND', 'Nie znaleziono rezerwacji.');
    requireSchoolAccess(user, findFacility(reservation.facilityId).schoolId);
    reservation.status = 'CANCELLED';
    return publicReservation(reservation);
  }],

  // Statystyki (N-001)
  ['GET', /^\/admin\/stats$/, (_p, _b, user, query) => {
    requireRole(user, ['MOSIR_ADMIN']);
    return usageStats(facilities, query);
  }],
  ['GET', /^\/schools\/([^/]+)\/stats$/, ([schoolId], _b, user, query) => {
    requireSchoolAccess(user, schoolId);
    return usageStats(facilities.filter((f) => f.schoolId === schoolId), query);
  }],

  // Serie firmowe
  ['GET', /^\/company-reservation-series$/, (_p, _b, user) => {
    const u = requireRole(user, ['MOSIR_ADMIN', 'SCHOOL_DIRECTOR']);
    return series.filter((s) => u.role === 'MOSIR_ADMIN' || findFacility(s.facilityId).schoolId === u.schoolId);
  }],
  ['POST', /^\/company-reservation-series$/, (_p, body, user) => {
    const input = body as CompanySeriesInput;
    const facility = findFacility(input.facilityId);
    requireSchoolAccess(user, facility.schoolId);
    const timeError = validateTimeRange(input.startsAtLocal, input.endsAtLocal);
    if (timeError) fail(400, 'INVALID_TIME_GRID', timeError);

    const dates: string[] = [];
    for (let d = input.validFrom; d <= input.validUntil; d = addDays(d, 1)) {
      if (isoWeekday(d) === input.weekday) dates.push(d);
    }
    if (dates.length === 0) fail(400, 'NO_OCCURRENCES', 'W podanym zakresie dat nie ma wybranego dnia tygodnia.');

    const occurrences = dates.map((date) => ({
      date,
      startsAt: toWarsawIso(date, input.startsAtLocal),
      endsAt: toWarsawIso(date, input.endsAtLocal),
    }));
    const conflicts = occurrences
      .filter((o) => reservations.some((r) => r.facilityId === facility.id && r.status === 'CONFIRMED' && overlaps(r.startsAt, r.endsAt, o.startsAt, o.endsAt)))
      .map((o) => o.date);
    if (conflicts.length > 0) {
      fail(409, 'RESERVATION_CONFLICT', 'Część terminów koliduje z istniejącymi rezerwacjami. Seria nie została zapisana.', { conflicts });
    }

    const created: CompanySeries = { ...input, id: newId('ser'), facilityName: facility.name, status: 'ACTIVE' };
    series.push(created);
    for (const o of occurrences) {
      reservations.push({
        id: newId('r'), facilityId: facility.id, facilityName: facility.name, type: 'COMPANY',
        startsAt: o.startsAt, endsAt: o.endsAt, participantsCount: input.participantsCount ?? 1,
        price: '0.00', status: 'CONFIRMED', ownerName: null, companyName: input.company.name, seriesId: created.id,
      });
    }
    return created;
  }],
  ['POST', /^\/company-reservation-series\/([^/]+)\/cancel$/, ([id], _b, user) => {
    const found = series.find((s) => s.id === id) ?? fail(404, 'SERIES_NOT_FOUND', 'Nie znaleziono serii.');
    requireSchoolAccess(user, findFacility(found.facilityId).schoolId);
    found.status = 'CANCELLED';
    const now = new Date();
    for (const r of reservations) {
      if (r.seriesId === id && new Date(r.startsAt) > now) r.status = 'CANCELLED';
    }
    return found;
  }],
];

export async function mockRequest(method: string, path: string, body: unknown, token: string | null): Promise<unknown> {
  await new Promise((resolve) => setTimeout(resolve, 150));
  const [pathname, search = ''] = path.split('?');
  const user = users.find((u) => token === `mock-${u.id}`) ?? null;
  for (const [m, pattern, handler] of routes) {
    const match = m === method ? pattern.exec(pathname) : null;
    if (match) {
      const result = handler(match.slice(1), (body ?? {}) as Body, user, new URLSearchParams(search));
      return result === undefined ? undefined : structuredClone(result);
    }
  }
  return fail(404, 'NOT_FOUND', `Atrapa API nie obsługuje: ${method} ${pathname}`);
}
