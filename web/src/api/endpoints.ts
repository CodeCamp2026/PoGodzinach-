// Wszystkie wywołania API panelu w jednym miejscu (ARCHITECTURE.md §8).
// Miejsca, gdzie kontrakt jest niepełny, są oznaczone „ZAŁOŻENIE” — do uzgodnienia z Osobą 1.
import { apiRequest } from './client';
import type {
  ActivationToken,
  AvailabilitySlot,
  CompanySeries,
  CompanySeriesInput,
  CurrentUser,
  Facility,
  FacilityInput,
  Member,
  Reservation,
  School,
  SchoolInput,
  StatsBucket,
  UsageStats,
} from '../types';

const q = (params: Record<string, string | undefined>) => {
  const entries = Object.entries(params).filter(([, v]) => v) as [string, string][];
  return entries.length ? `?${new URLSearchParams(entries)}` : '';
};

// --- Auth (§8.1) ---

// ZAŁOŻENIE: login zwraca { accessToken } (format sesji/JWT — T-002).
export const login = (email: string, password: string) =>
  apiRequest<{ accessToken: string }>('POST', '/auth/login', { email, password });

export const logout = () => apiRequest<void>('POST', '/auth/logout');

export const getMe = () => apiRequest<CurrentUser>('GET', '/auth/me');

export const activateDirector = (input: {
  activationToken: string;
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}) => apiRequest<void>('POST', '/auth/activate-director', input);

// --- MOSiR (§8.2) ---

export const listSchools = () => apiRequest<School[]>('GET', '/admin/schools');

export const getSchool = (id: string) => apiRequest<School>('GET', `/admin/schools/${id}`);

export const createSchool = (input: SchoolInput) => apiRequest<School>('POST', '/admin/schools', input);

export const updateSchool = (id: string, input: SchoolInput) =>
  apiRequest<School>('PATCH', `/admin/schools/${id}`, input);

// ZAŁOŻENIE: odpowiedź { activationToken, expiresAt }.
export const generateActivationToken = (schoolId: string) =>
  apiRequest<ActivationToken>('POST', `/admin/schools/${schoolId}/activation-token`);

export const listAllFacilities = () => apiRequest<Facility[]>('GET', '/admin/facilities');

export const createFacility = (schoolId: string, input: FacilityInput) =>
  apiRequest<Facility>('POST', `/admin/schools/${schoolId}/facilities`, input);

export const updateFacility = (id: string, input: Partial<FacilityInput>) =>
  apiRequest<Facility>('PATCH', `/admin/facilities/${id}`, input);

export const deactivateFacility = (id: string) => apiRequest<void>('DELETE', `/admin/facilities/${id}`);

// --- Panel szkoły (§8.3) ---

export const listSchoolFacilities = (schoolId: string) =>
  apiRequest<Facility[]>('GET', `/schools/${schoolId}/facilities`);

export const listMembers = (schoolId: string) => apiRequest<Member[]>('GET', `/schools/${schoolId}/members`);

// ZAŁOŻENIE: operatora dodaje się po emailu istniejącego konta; body { email }.
export const addOperator = (schoolId: string, email: string) =>
  apiRequest<Member>('POST', `/schools/${schoolId}/members`, { email });

export const removeMember = (schoolId: string, userId: string) =>
  apiRequest<void>('DELETE', `/schools/${schoolId}/members/${userId}`);

// ZAŁOŻENIE: odpowiedź { slots: [...] } dla zakresu from–to.
export const getAvailability = (facilityId: string, from: string, to: string) =>
  apiRequest<{ slots: AvailabilitySlot[] }>('GET', `/facilities/${facilityId}/availability${q({ from, to })}`);

// ZAŁOŻENIE: PUT zastępuje wszystkie przedziały obiektu w zakresie from–to podanymi `slots`.
// Kontrakt w ARCHITECTURE.md ma tylko { slots } — bez zakresu nie da się wyczyścić całego dnia.
export const saveAvailability = (
  schoolId: string,
  facilityId: string,
  body: { from: string; to: string; slots: AvailabilitySlot[] },
) => apiRequest<{ slots: AvailabilitySlot[] }>('PUT', `/schools/${schoolId}/facilities/${facilityId}/availability`, body);

// --- Rezerwacje (§8.5) ---

// ZAŁOŻENIE: brak tego endpointu w ARCHITECTURE.md — lista rezerwacji placówki dla dyrektora.
export const listSchoolReservations = (
  schoolId: string,
  params: { facilityId?: string; from?: string; to?: string },
) => apiRequest<Reservation[]>('GET', `/schools/${schoolId}/reservations${q(params)}`);

export const cancelReservation = (id: string) => apiRequest<Reservation>('POST', `/reservations/${id}/cancel`);

// --- Statystyki (N-001, nice-to-have) ---

// ZAŁOŻENIE: brak tych endpointów w ARCHITECTURE.md. Daty YYYY-MM-DD (Warszawa), zakres włącznie;
// sposób liczenia opisuje computeUsageStats w lib/usageStats.ts.
type StatsQuery = { from: string; to: string; bucket: StatsBucket };

export const getAdminStats = ({ from, to, bucket }: StatsQuery) =>
  apiRequest<UsageStats>('GET', `/admin/stats${q({ from, to, bucket })}`);

export const getSchoolStats = (schoolId: string, { from, to, bucket }: StatsQuery) =>
  apiRequest<UsageStats>('GET', `/schools/${schoolId}/stats${q({ from, to, bucket })}`);

// --- Serie firmowe (§8.6) ---

export const listCompanySeries = () => apiRequest<CompanySeries[]>('GET', '/company-reservation-series');

// ZAŁOŻENIE: przy kolizji 409 { code: "RESERVATION_CONFLICT", message, conflicts: ["YYYY-MM-DD", ...] }.
export const createCompanySeries = (input: CompanySeriesInput) =>
  apiRequest<CompanySeries>('POST', '/company-reservation-series', input);

export const cancelCompanySeries = (id: string) =>
  apiRequest<CompanySeries>('POST', `/company-reservation-series/${id}/cancel`);
