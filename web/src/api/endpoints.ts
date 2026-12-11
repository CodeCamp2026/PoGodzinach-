// Wszystkie wywołania API panelu w jednym miejscu (ARCHITECTURE.md §8).
// Miejsca, gdzie kontrakt jest niepełny, są oznaczone „ZAŁOŻENIE” — do uzgodnienia z Osobą 1.
import { apiRequest } from './client';
import type {
  AccessEvent,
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

// Backend zwraca { token, user }; panel używa tokenu sesji jako Bearer.
export const login = async (email: string, password: string) => {
  const response = await apiRequest<{ token: string; user: CurrentUser }>('POST', '/auth/login', { email, password });
  return { accessToken: response.token };
};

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

// Odpowiedź { activationToken, expiresAt }.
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

// Dyrektor dodaje obiekt wyłącznie do własnej placówki — zakres szkoły sprawdza backend.
export const createSchoolFacility = (schoolId: string, input: FacilityInput) =>
  apiRequest<Facility>('POST', `/schools/${schoolId}/facilities`, input);

export const listMembers = (schoolId: string) => apiRequest<Member[]>('GET', `/schools/${schoolId}/members`);

// Operatora dodaje się po emailu istniejącego konta; body { email }.
export const addOperator = (schoolId: string, email: string) =>
  apiRequest<Member>('POST', `/schools/${schoolId}/members`, { email });

export const removeMember = (schoolId: string, userId: string) =>
  apiRequest<void>('DELETE', `/schools/${schoolId}/members/${userId}`);

// Odpowiedź { slots, busy } dla zakresu from–to; panel korzysta z samych slotów.
export const getAvailability = (facilityId: string, from: string, to: string) =>
  apiRequest<{ slots: AvailabilitySlot[] }>('GET', `/facilities/${facilityId}/availability${q({ from, to })}`);

// PUT zastępuje wszystkie przedziały obiektu w zakresie from–to podanymi `slots`.
// Samo { slots } nie pozwala wyczyścić całego dnia, dlatego dosyłamy zakres.
export const saveAvailability = (
  schoolId: string,
  facilityId: string,
  body: { from: string; to: string; slots: AvailabilitySlot[] },
) => apiRequest<{ slots: AvailabilitySlot[] }>('PUT', `/schools/${schoolId}/facilities/${facilityId}/availability`, body);

// --- Rezerwacje (§8.5) ---

// Lista rezerwacji placówki dla dyrektora (opcjonalny obiekt i zakres czasu).
export const listSchoolReservations = (
  schoolId: string,
  params: { facilityId?: string; from?: string; to?: string },
) => apiRequest<Reservation[]>('GET', `/schools/${schoolId}/reservations${q(params)}`);

export const cancelReservation = (id: string) =>
  apiRequest<{ id: string; status: string }>('POST', `/reservations/${id}/cancel`);

// --- Logi wejść/wyjść (§8.4) ---

// Ostatnie zdarzenia dostępu do obiektu. Backend ogranicza zakres szkoły i zwraca
// wyłącznie aktywne obiekty; `limit` mieści się w 1–200 (domyślnie 50).
export const listFacilityAccessEvents = async (facilityId: string, limit?: number) => {
  const response = await apiRequest<{ items: AccessEvent[] }>(
    'GET',
    `/facilities/${facilityId}/access-events${q({ limit: limit ? String(limit) : undefined })}`,
  );
  return response.items;
};

// --- Statystyki (N-001, nice-to-have) ---

// Daty YYYY-MM-DD (Warszawa), zakres włącznie; sposób liczenia opisuje computeUsageStats
// w lib/usageStats.ts (backend liczy tak samo).
type StatsQuery = { from: string; to: string; bucket: StatsBucket };

export const getAdminStats = ({ from, to, bucket }: StatsQuery) =>
  apiRequest<UsageStats>('GET', `/admin/stats${q({ from, to, bucket })}`);

export const getSchoolStats = (schoolId: string, { from, to, bucket }: StatsQuery) =>
  apiRequest<UsageStats>('GET', `/schools/${schoolId}/stats${q({ from, to, bucket })}`);

// --- Serie firmowe (§8.6) ---

export const listCompanySeries = () => apiRequest<CompanySeries[]>('GET', '/company-reservation-series');

// Backend odpowiada { series, createdOccurrences }; panel potrzebuje samej serii.
export const createCompanySeries = async (input: CompanySeriesInput) => {
  const response = await apiRequest<{ series: CompanySeries; createdOccurrences: number }>(
    'POST',
    '/company-reservation-series',
    input,
  );
  return response.series;
};

export const cancelCompanySeries = (id: string) =>
  apiRequest<{ seriesId: string; cancelledReservations: number; seriesStatus: string }>(
    'POST',
    `/company-reservation-series/${id}/cancel`,
  );
