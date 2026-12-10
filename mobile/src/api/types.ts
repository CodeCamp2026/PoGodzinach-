// Typy domenowe kontraktu API (ARCHITECTURE.md, prefix /api/v1).
// Pola oznaczone „ZAŁOŻENIE” nie są jeszcze opisane w ARCHITECTURE.md — do potwierdzenia z backendem.
// Czasy to stringi ISO-8601 z offsetem (strefa Europe/Warsaw).

export type IsoDateTime = string;
export type Uuid = string;

// ---------- Błędy ----------

export type ApiErrorBody = {
  code: string;
  message: string;
};

// ---------- Auth / użytkownik ----------

export type Role = 'USER' | 'SCHOOL_OPERATOR' | 'SCHOOL_DIRECTOR' | 'MOSIR_ADMIN';

export type User = {
  id: Uuid;
  email: string;
  firstName: string | null;
  lastName: string | null;
  role: Role;
  /** Placówka operatora/dyrektora; null dla USER i MOSIR_ADMIN. */
  schoolId: Uuid | null;
};

export type LoginRequest = {
  email: string;
  password: string;
};

/** ZAŁOŻENIE: POST /auth/register nie jest jeszcze w ARCHITECTURE.md. */
export type RegisterRequest = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

/** ZAŁOŻENIE: odpowiedź login/register = token JWT + dane użytkownika. */
export type AuthResponse = {
  token: string;
  user: User;
};

// ---------- Obiekty ----------

export type FacilityType = 'PITCH' | 'POOL' | 'GYM' | 'COURT' | 'OTHER';

export type Facility = {
  id: Uuid;
  schoolId: Uuid;
  name: string;
  type: FacilityType;
  description: string | null;
  /** Domyślnie adres szkoły. */
  address: string | null;
  latitude: number;
  longitude: number;
  capacity: number | null;
};

export type FacilityFilters = {
  type?: FacilityType;
  schoolId?: Uuid;
  lat?: number;
  lng?: number;
  radiusKm?: number;
};

// ---------- Dostępność ----------

export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE';

/** Brak slotu w danym czasie = obiekt zamknięty. */
export type AvailabilitySlot = {
  id: Uuid;
  facilityId: Uuid;
  startsAt: IsoDateTime;
  endsAt: IsoDateTime;
  status: AvailabilityStatus;
  note: string | null;
};

/** Przedział zajęty przez potwierdzoną rezerwację kogokolwiek — bez danych osobowych. */
export type BusyInterval = {
  startsAt: IsoDateTime;
  endsAt: IsoDateTime;
};

/** Odpowiedź GET /facilities/{id}/availability (decyzja organizatora: zajęte terminy w MVP). */
export type FacilityAvailability = {
  slots: AvailabilitySlot[];
  busy: BusyInterval[];
};

// ---------- Rezerwacje ----------

/** COMPANY tworzy wyłącznie dyrektor w panelu web; mobilka tworzy INDIVIDUAL i GROUP. */
export type ReservationType = 'INDIVIDUAL' | 'GROUP' | 'COMPANY';

export type ReservationStatus = 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

export type Reservation = {
  id: Uuid;
  facilityId: Uuid;
  /** ZAŁOŻENIE: nazwa obiektu dołączana do odpowiedzi, aby lista nie wymagała osobnych zapytań. */
  facilityName?: string;
  type: ReservationType;
  startsAt: IsoDateTime;
  endsAt: IsoDateTime;
  participantsCount: number;
  /** Zawsze 0.00 — backend może zwrócić liczbę albo string NUMERIC. */
  price: number | string;
  status: ReservationStatus;
  createdAt: IsoDateTime;
};

/** Cenę i status ustawia backend — nie wysyłamy ich. */
export type CreateReservationRequest = {
  facilityId: Uuid;
  type: 'INDIVIDUAL' | 'GROUP';
  startsAt: IsoDateTime;
  endsAt: IsoDateTime;
  participantsCount: number;
};

// ---------- Dostęp (kod QR) ----------

/** ZAŁOŻENIE: kształt odpowiedzi POST /reservations/{id}/access-token nie jest opisany w ARCHITECTURE.md. */
export type AccessTokenResponse = {
  /** Losowy, nieprzezroczysty credential zapisany w kodzie QR. */
  credential: string;
  validFrom: IsoDateTime;
  validUntil: IsoDateTime;
};

/** Aplikacja przekazuje credential wyłącznie kodem QR. */
export type AccessMethod = 'QR';

export type VerifyRequest = {
  credential: string;
  method: AccessMethod;
  facilityId: Uuid;
};

export type AccessDirection = 'ENTRY' | 'EXIT';

export type VerifyResponse = {
  granted: boolean;
  result: 'ACCESS_GRANTED' | 'ACCESS_DENIED';
  /** Pierwszy skan = ENTRY, drugi = EXIT (pole spoza ARCHITECTURE.md — do potwierdzenia z backendem). */
  direction?: AccessDirection;
  reason?: string;
  reservationId?: Uuid;
  facilityName?: string;
  validUntil?: IsoDateTime;
};
