// Wyszukiwanie adresu po współrzędnych i odwrotnie — Nominatim, wyszukiwarka OpenStreetMap
// (te same dane co mapa OpenFreeMap). Zasady usługi: maks. 1 zapytanie na sekundę, bez podpowiedzi
// przy każdym znaku — dlatego pytamy po kliknięciu „Znajdź na mapie” albo po wskazaniu punktu na mapie.
// https://operations.osmfoundation.org/policies/nominatim/

const NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
const MIN_INTERVAL_MS = 1100;

export interface GeocodeResult {
  label: string;
  latitude: number;
  longitude: number;
  /** Miejscowość z wyniku — do odfiltrowania trafień z innych miast. */
  city?: string;
}

/** Wynik wyszukiwania; `streetOnly` = nie znaleziono numeru budynku, punkt wskazuje samą ulicę. */
export interface GeocodeOutcome {
  results: GeocodeResult[];
  streetOnly: boolean;
}

interface NominatimPlace {
  display_name: string;
  lat: string;
  lon: string;
  name?: string;
  address?: Record<string, string | undefined>;
  error?: string;
}

/** 6 miejsc po przecinku ≈ 10 cm — więcej nie ma sensu. */
export const roundCoordinate = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * Sam adres bez nazwy obiektu: „ulica numer, kod miasto”, np. „Prezydenta Gabriela Narutowicza 4, 20-004 Lublin”.
 * Bez szczegółów adresu — pełna nazwa z Nominatim.
 */
export function formatAddress(place: NominatimPlace): string {
  const a = place.address;
  if (!a) return place.display_name;
  const street = a.road ?? a.pedestrian ?? a.square ?? a.footway;
  const city = a.city ?? a.town ?? a.village ?? a.hamlet ?? a.municipality;
  if (!street && !city) return place.display_name;
  const streetPart = [street, a.house_number].filter(Boolean).join(' ');
  const cityPart = [a.postcode, city].filter(Boolean).join(' ');
  return [streetPart, cityPart].filter(Boolean).join(', ');
}

/** Jak `formatAddress`, ale z nazwą obiektu (np. biblioteki) na początku. */
export function formatPlaceLabel(place: NominatimPlace): string {
  const address = formatAddress(place);
  const a = place.address;
  const street = a?.road ?? a?.pedestrian ?? a?.square ?? a?.footway;
  const city = a?.city ?? a?.town ?? a?.village ?? a?.hamlet ?? a?.municipality;
  const name = place.name && place.name !== street && place.name !== city ? place.name : null;
  if (!name || address === place.display_name) return address;
  return `${name}, ${address}`;
}

export function parseNominatim(places: NominatimPlace[]): GeocodeResult[] {
  return places
    .map((p) => {
      const a = p.address;
      const city = a?.city ?? a?.town ?? a?.village ?? a?.hamlet ?? a?.municipality;
      return { label: formatPlaceLabel(p), latitude: Number(p.lat), longitude: Number(p.lon), ...(city ? { city } : {}) };
    })
    .filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude))
    // Kilka odcinków tej samej ulicy ma identyczny opis — na liście wystarczy pierwszy.
    .filter((r, i, all) => all.findIndex((o) => o.label === r.label) === i)
    .map((r) => ({ ...r, latitude: roundCoordinate(r.latitude), longitude: roundCoordinate(r.longitude) }));
}

// Nominatim nie rozpoznaje skrótów typu ulicy — z „ul.” zwraca 0 wyników, bez niego znajduje adres.
const STREET_PREFIX = /(^|,)\s*(ul\.?|ulica|al\.|aleja|aleje|os\.|osiedle|pl\.)\s+/gi;
const HOUSE_NUMBER = /\s+\d+[a-z]?(\s*[/-]\s*\d+[a-z]?)?(?=\s*(,|$))/gi;
const POSTCODE = /\b\d{2}-\d{3}\b/g;

const normalize = (s: string) => s.toLocaleLowerCase('pl').replace(/\s+/g, ' ').trim();

/** Adres w formacie „ulica numer, miasto” → zapytanie dla Nominatim (bez skrótów typu ulicy). */
export function toSearchQuery(address: string): string {
  return address.replace(STREET_PREFIX, '$1 ').replace(/\s+/g, ' ').trim();
}

/** To samo zapytanie bez numeru budynku — gdy OpenStreetMap nie zna numeru, szukamy samej ulicy. */
export function withoutHouseNumber(query: string): string {
  return query.replace(HOUSE_NUMBER, '').replace(/\s+/g, ' ').trim();
}

/** Miasto z adresu „ulica numer, [kod] miasto” — ostatnia część po przecinku, bez kodu pocztowego. */
export function cityOf(address: string): string | null {
  const parts = address.split(',');
  if (parts.length < 2) return null;
  const city = normalize(parts[parts.length - 1].replace(POSTCODE, ''));
  return city || null;
}

/** Tylko trafienia z wpisanego miasta (bez miasta w adresie — wszystkie). */
export function inCity(results: GeocodeResult[], city: string | null): GeocodeResult[] {
  if (!city) return results;
  return results.filter((r) => r.city && normalize(r.city) === city);
}

let lastRequest = 0;

/** Wspólny limit Nominatim: maks. jedno zapytanie na ~1 sekundę, także dla wyszukiwania i ustalania adresu. */
async function nominatimFetch(url: string): Promise<unknown> {
  const wait = lastRequest + MIN_INTERVAL_MS - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  lastRequest = Date.now();

  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Usługa adresowa nie odpowiada (${response.status}). Spróbuj za chwilę.`);
  return response.json();
}

async function searchNominatim(query: string): Promise<GeocodeResult[]> {
  const params = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    countrycodes: 'pl',
    limit: '5',
    addressdetails: '1',
    'accept-language': 'pl',
  });
  return parseNominatim((await nominatimFetch(`${NOMINATIM_URL}?${params}`)) as NominatimPlace[]);
}

/**
 * Kolejność prób: dokładny adres w wpisanym mieście → sama ulica w tym mieście → cokolwiek z pierwszego
 * zapytania (np. literówka w nazwie miasta). Nominatim potrafi zwrócić „Szkolna 3” z innego miasta,
 * gdy w wpisanym brakuje tego numeru — wtedy lepsza jest pinezka na właściwej ulicy.
 */
export async function geocodeAddress(address: string): Promise<GeocodeOutcome> {
  const query = toSearchQuery(address);
  const city = cityOf(address);
  const exact = await searchNominatim(query);
  const exactInCity = inCity(exact, city);
  if (exactInCity.length > 0) return { results: exactInCity, streetOnly: false };

  const streetQuery = withoutHouseNumber(query);
  if (streetQuery !== query) {
    const street = inCity(await searchNominatim(streetQuery), city);
    if (street.length > 0) return { results: street, streetOnly: true };
  }
  return { results: exact, streetOnly: false };
}

/**
 * Odwrotność `geocodeAddress`: punkt na mapie → adres (Nominatim `/reverse`). Zwraca `null`, gdy w tym
 * miejscu nie ma adresu (np. środek lasu) — wtedy użytkownik wpisuje adres ręcznie.
 */
export async function reverseGeocode(latitude: number, longitude: number): Promise<GeocodeResult | null> {
  const params = new URLSearchParams({
    lat: String(latitude),
    lon: String(longitude),
    format: 'jsonv2',
    zoom: '18',
    addressdetails: '1',
    'accept-language': 'pl',
  });
  const place = (await nominatimFetch(`${NOMINATIM_REVERSE_URL}?${params}`)) as NominatimPlace;
  if (place.error || !place.display_name) return null;
  const city = place.address?.city ?? place.address?.town ?? place.address?.village ?? place.address?.hamlet ?? place.address?.municipality;
  return {
    label: formatAddress(place),
    latitude: roundCoordinate(latitude),
    longitude: roundCoordinate(longitude),
    ...(city ? { city } : {}),
  };
}
