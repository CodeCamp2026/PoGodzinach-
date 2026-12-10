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
  /** Placówka operatora/dyrektora; backend pomija pole dla USER i MOSIR_ADMIN. */
  schoolId?: Uuid | null;
};

export type LoginRequest = {
  email: string;
  password: string;
};

/** POST /auth/register — backend: firstName/lastName opcjonalne, hasło min. 8 znaków. */
export type RegisterRequest = {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
};

/** Odpowiedź login/register: token sesji (nieprzezroczysty) + dane użytkownika. */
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
  schoolName?: string;
  description: string | null;
  /** Domyślnie adres szkoły. */
  address: string | null;
  /** Backend: Double? — obiekt bez współrzędnych nie trafia na mapę. */
  latitude: number | null;
  longitude: number | null;
  capacity: number | null;
  /** Publiczna lista zwraca tylko aktywne obiekty. */
  isActive?: boolean;
};

export type FacilityFilters = {
  /** Filtrowany w aplikacji — backend obsługuje tylko `schoolId`. */
  type?: FacilityType;
  schoolId?: Uuid;
};

// ---------- Dostępność ----------

export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE';

/** Brak slotu w danym czasie = obiekt zamknięty. */
export type AvailabilitySlot = {
  id: Uuid;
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
  /** Nazwa obiektu dołączana przez backend (może być null). */
  facilityName?: string | null;
  userId?: Uuid | null;
  type: ReservationType;
  startsAt: IsoDateTime;
  endsAt: IsoDateTime;
  participantsCount: number;
  /** Zawsze 0.00 — backend może zwrócić liczbę albo string NUMERIC. */
  price: number | string;
  status: ReservationStatus;
  createdAt: IsoDateTime | null;
};

/** Cenę i status ustawia backend — nie wysyłamy ich. */
export type CreateReservationRequest = {
  facilityId: Uuid;
  type: 'INDIVIDUAL' | 'GROUP';
  startsAt: IsoDateTime;
  endsAt: IsoDateTime;
  participantsCount: number;
};

// ---------- Dostęp (QR i NFC) ----------

/** Odpowiedź POST /reservations/{id}/access-token. */
export type AccessTokenResponse = {
  /** Losowy, nieprzezroczysty credential. Wejście i wyjście muszą użyć tego samego. */
  credential: string;
  validFrom: IsoDateTime;
  validUntil: IsoDateTime;
};

export type AccessDirection = 'ENTRY' | 'EXIT';

/** POST /access/challenges */
export type CreateChallengeRequest = {
  facilityId: Uuid;
  direction: AccessDirection;
};

export type Challenge = {
  challengeId: Uuid;
  code: string;
  expiresAt: IsoDateTime;
};

export type ChallengeStatus = 'PENDING' | 'GRANTED' | 'DENIED' | 'EXPIRED';

export type ChallengeStatusResponse = {
  challengeId: Uuid;
  status: ChallengeStatus;
  reason?: string | null;
};

/** POST /access/check-in — `challengeCode` bez prefiksu `pgd-access:v1:`. */
export type CheckInRequest = {
  challengeCode: string;
  credential: string;
};

export type CheckInResponse = {
  granted: boolean;
  result: 'ACCESS_GRANTED' | 'ACCESS_DENIED';
  reservationId?: Uuid;
  facilityName?: string;
  validUntil?: IsoDateTime;
  reason?: string;
};

/** Wpis z GET /access/my-history — próba wejścia/wyjścia zalogowanego użytkownika. */
export type AccessEvent = {
  id: Uuid;
  facilityId: Uuid;
  facilityName: string;
  reservationId?: Uuid | null;
  direction: AccessDirection;
  method: string;
  result: 'GRANTED' | 'DENIED';
  reason?: string | null;
  createdAt: IsoDateTime;
};

export type AccessEventList = {
  items: AccessEvent[];
};

/** /access/verify jest w aplikacji używany tylko dla NFC. */
export type AccessMethod = 'NFC';

export type VerifyRequest = {
  credential: string;
  method: AccessMethod;
  facilityId: Uuid;
};

export type VerifyResponse = {
  granted: boolean;
  result: 'ACCESS_GRANTED' | 'ACCESS_DENIED';
  /** Backend sam przyjmuje pierwszy odczyt jako wejście, drugi jako wyjście. */
  direction?: AccessDirection;
  reason?: string;
  facilityName?: string;
  validUntil?: IsoDateTime;
};
