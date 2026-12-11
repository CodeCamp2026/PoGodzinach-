// Typy danych zgodne z ARCHITECTURE.md (§5, §8). Pola w camelCase, jak w przykładach JSON.

export type Role = 'MOSIR_ADMIN' | 'SCHOOL_DIRECTOR' | 'SCHOOL_OPERATOR' | 'USER';

export interface CurrentUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  // Założenie: /auth/me zwraca placówkę dyrektora/operatora (null dla MOSiR i mieszkańca).
  schoolId: string | null;
}

export interface School {
  id: string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
}

export type SchoolInput = Omit<School, 'id'>;

export interface ActivationToken {
  activationToken: string;
  expiresAt: string;
}

export type FacilityType = 'PITCH' | 'POOL' | 'GYM' | 'COURT' | 'OTHER';

export interface Facility {
  id: string;
  schoolId: string;
  name: string;
  type: FacilityType;
  description: string | null;
  capacity: number | null;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
}

export type FacilityInput = Omit<Facility, 'id' | 'schoolId' | 'isActive'>;

export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE';

export interface AvailabilitySlot {
  id?: string;
  startsAt: string;
  endsAt: string;
  status: AvailabilityStatus;
  note?: string | null;
}

export type ReservationType = 'INDIVIDUAL' | 'GROUP' | 'COMPANY';
export type ReservationStatus = 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';

export interface Reservation {
  id: string;
  facilityId: string;
  facilityName: string;
  type: ReservationType;
  startsAt: string;
  endsAt: string;
  participantsCount: number;
  price: string;
  status: ReservationStatus;
  ownerName: string | null;
  companyName: string | null;
}

export interface Member {
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: 'DIRECTOR' | 'OPERATOR';
}

export interface Company {
  name: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export interface CompanySeriesInput {
  company: Company;
  facilityId: string;
  weekday: number; // 1 = poniedziałek … 7 = niedziela
  startsAtLocal: string; // HH:MM
  endsAtLocal: string;
  validFrom: string; // YYYY-MM-DD
  validUntil: string;
  participantsCount: number | null;
}

// Statystyki wykorzystania (N-001, nice-to-have). ZAŁOŻENIE: brak kontraktu w ARCHITECTURE.md.
// Daty lokalne (Europe/Warsaw), zakres from–to włącznie. „Zarezerwowane” = minuty rezerwacji
// (bez anulowanych) mieszczące się w przedziałach AVAILABLE, więc wykorzystanie nie przekracza 100%.
export type StatsBucket = 'day' | 'month';

export interface UsageBucket {
  key: string; // YYYY-MM-DD (day) albo YYYY-MM (month)
  availableMinutes: number;
  reservedMinutes: number;
}

export interface FacilityUsage {
  facilityId: string;
  facilityName: string;
  facilityType: FacilityType;
  isActive: boolean;
  schoolId: string;
  schoolName: string;
  availableMinutes: number;
  reservedMinutes: number;
  reservations: number;
}

export interface UsageStats {
  from: string;
  to: string;
  bucket: StatsBucket;
  totals: {
    availableMinutes: number;
    reservedMinutes: number;
    reservations: number;
    participants: number;
    cancelled: number;
  };
  byType: Record<ReservationType, number>;
  buckets: UsageBucket[];
  facilities: FacilityUsage[];
}

// Logi wejść/wyjść (ARCHITECTURE.md §8.4). Endpoint jest tylko do odczytu.
export type AccessDirection = 'ENTRY' | 'EXIT';
export type AccessMethod = 'QR' | 'NFC';
export type AccessResult = 'GRANTED' | 'DENIED';

export interface AccessEvent {
  id: string;
  facilityId: string;
  facilityName: string;
  reservationId: string | null;
  userId: string | null;
  userFirstName: string | null;
  userLastName: string | null;
  userEmail: string | null;
  direction: AccessDirection;
  method: AccessMethod;
  result: AccessResult;
  reason: string | null;
  createdAt: string;
}

// Seria zwracana przez backend: nazwy firmy i obiektu są dołączone do odpowiedzi.
export interface CompanySeries {
  id: string;
  companyId: string;
  companyName: string | null;
  facilityId: string;
  facilityName: string | null;
  weekday: number;
  startsAtLocal: string;
  endsAtLocal: string;
  validFrom: string;
  validUntil: string;
  participantsCount: number | null;
  status: 'ACTIVE' | 'CANCELLED';
}
