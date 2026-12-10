// Daty i etykiety rezerwacji. Czasy liczone w strefie urządzenia (zakładamy Europe/Warsaw).
import type { IsoDateTime, ReservationStatus, ReservationType } from '@/api/types';

const WEEKDAYS = ['Nd', 'Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob'];
const WEEKDAYS_LONG = ['Niedziela', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota'];
const MONTHS = [
  'stycznia',
  'lutego',
  'marca',
  'kwietnia',
  'maja',
  'czerwca',
  'lipca',
  'sierpnia',
  'września',
  'października',
  'listopada',
  'grudnia',
];

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** ISO-8601 z lokalnym offsetem, np. 2027-01-12T16:00:00+01:00. */
export function toLocalIso(date: Date): IsoDateTime {
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:00` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/** „16:00” */
export function formatTime(value: Date | IsoDateTime): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** „11 grudnia”, z rokiem tylko spoza bieżącego roku: „11 grudnia 2025”. */
function dayAndMonth(date: Date): string {
  const year = date.getFullYear() === new Date().getFullYear() ? '' : ` ${date.getFullYear()}`;
  return `${date.getDate()} ${MONTHS[date.getMonth()]}${year}`;
}

/** „Czw, 11 grudnia” */
export function formatDate(value: Date | IsoDateTime): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  return `${WEEKDAYS[date.getDay()]}, ${dayAndMonth(date)}`;
}

/** „Czwartek, 11 grudnia” */
export function formatLongDate(date: Date): string {
  return `${WEEKDAYS_LONG[date.getDay()]}, ${dayAndMonth(date)}`;
}

/** Etykieta dnia w siatce dni: { weekday: „Czw”, day: „11” }. */
export function dayLabel(date: Date): { weekday: string; day: string } {
  return { weekday: WEEKDAYS[date.getDay()], day: String(date.getDate()) };
}

/** „1 h 30 min” */
export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** „Czw, 11 grudnia · 16:00–17:30”; przez północ: „Czw, 10 grudnia · 23:00–00:30 (Pt)”. */
export function formatRange(startsAt: IsoDateTime, endsAt: IsoDateTime): string {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const endsNextDay = startOfDay(end).getTime() > startOfDay(start).getTime() && end.getTime() > startOfDay(end).getTime();
  const endDay = endsNextDay ? ` (${WEEKDAYS[end.getDay()]})` : '';
  return `${formatDate(start)} · ${formatTime(start)}–${formatTime(end)}${endDay}`;
}

/** Cena zawsze 0,00 zł; backend może zwrócić liczbę albo string. */
export function formatPrice(price: number | string): string {
  return `${Number(price).toFixed(2).replace('.', ',')} zł`;
}

export const TYPE_LABELS: Record<ReservationType, string> = {
  INDIVIDUAL: 'Indywidualna',
  GROUP: 'Grupowa',
  COMPANY: 'Firmowa',
};

export const STATUS_LABELS: Record<ReservationStatus, string> = {
  CONFIRMED: 'Potwierdzona',
  CANCELLED: 'Anulowana',
  EXPIRED: 'Wygasła',
};
