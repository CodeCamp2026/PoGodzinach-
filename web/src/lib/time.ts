// Czas i siatka kalendarza. Strefa obiektów: Europe/Warsaw (ARCHITECTURE.md §6).
import type { AvailabilitySlot, AvailabilityStatus } from '../types';

export const TIME_ZONE = 'Europe/Warsaw';
export const SLOT_MINUTES = 30;
export const MIN_RESERVATION_MINUTES = 60;

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function fromMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function isOnGrid(hhmm: string): boolean {
  return toMinutes(hhmm) % SLOT_MINUTES === 0;
}

// Zaokrąglenie w dół / w górę do siatki 30 min (np. lekcja 08:00–08:45 → 08:00–09:00).
export const floorToGrid = (hhmm: string) => fromMinutes(Math.floor(toMinutes(hhmm) / SLOT_MINUTES) * SLOT_MINUTES);
export const ceilToGrid = (hhmm: string) => fromMinutes(Math.ceil(toMinutes(hhmm) / SLOT_MINUTES) * SLOT_MINUTES);

// Godziny rozpoczęcia kolejnych komórek 30-minutowych w zakresie [start, end).
export function gridTimes(start: string, end: string): string[] {
  const times: string[] = [];
  for (let m = toMinutes(start); m < toMinutes(end); m += SLOT_MINUTES) {
    times.push(fromMinutes(m));
  }
  return times;
}

// Formatery tworzymy raz — konstruktor Intl jest kosztowny, a statystyki wołają te funkcje tysiące razy.
const OFFSET_FORMAT = new Intl.DateTimeFormat('en-US', { timeZone: TIME_ZONE, timeZoneName: 'longOffset' });
const PARTS_FORMAT = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

// Offset strefy Warszawy (np. "+01:00" zimą, "+02:00" latem) dla podanej daty i godziny.
export function warsawOffset(date: string, time: string): string {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  // Przybliżenie: chwila liczona jak UTC; różnica ma znaczenie tylko w nocy zmiany czasu.
  const instant = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const name = OFFSET_FORMAT.formatToParts(instant)
    .find((p) => p.type === 'timeZoneName')?.value;
  const offset = name?.replace('GMT', '') ?? '';
  return offset === '' ? '+00:00' : offset;
}

// Data i godzina lokalna w Warszawie -> ISO-8601 z offsetem, np. 2027-01-12T16:00:00+01:00.
export function toWarsawIso(date: string, time: string): string {
  return `${date}T${time}:00${warsawOffset(date, time)}`;
}

// ISO-8601 -> data (YYYY-MM-DD) i godzina (HH:MM) w Warszawie.
export function warsawParts(iso: string): { date: string; time: string } {
  const parts = PARTS_FORMAT.formatToParts(new Date(iso));

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour')}:${get('minute')}` };
}

export function todayInWarsaw(): string {
  return warsawParts(new Date().toISOString()).date;
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// 1 = poniedziałek … 7 = niedziela
export function isoWeekday(date: string): number {
  const day = new Date(`${date}T12:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

// Poniedziałek tygodnia, w którym leży data.
export function startOfWeek(date: string): string {
  return addDays(date, 1 - isoWeekday(date));
}

export const WEEKDAY_SHORT = ['', 'Pon', 'Wt', 'Śr', 'Czw', 'Pt', 'Sob', 'Ndz'];

export const WEEKDAY_NAMES =['', 'Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

export function formatDate(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}.${m}.${y}`;
}

export function formatDateTime(iso: string): string {
  const { date, time } = warsawParts(iso);
  return `${formatDate(date)} ${time}`;
}

// --- Siatka dostępności jednego dnia ---

// Jedna komórka 30-minutowa. status null = nieustawione (domyślnie zamknięte).
export interface Cell {
  time: string;
  status: AvailabilityStatus | null;
  note: string;
}

// Ciągły przedział komórek o tym samym statusie i notatce.
export interface Run {
  start: string;
  end: string;
  status: AvailabilityStatus;
  note: string;
}

// Minuty od początku dnia `date` (może wyjść poza 0–1440, gdy chwila jest w innym dniu).
function minutesOnDate(iso: string, date: string): number {
  const parts = warsawParts(iso);
  if (parts.date < date) return -Infinity;
  if (parts.date > date) return Infinity;
  return toMinutes(parts.time);
}

export function slotsToCells(slots: AvailabilitySlot[], date: string, times: string[]): Cell[] {
  return times.map((time) => {
    const start = toMinutes(time);
    const slot = slots.find(
      (s) => minutesOnDate(s.startsAt, date) <= start && minutesOnDate(s.endsAt, date) >= start + SLOT_MINUTES,
    );
    return { time, status: slot?.status ?? null, note: slot?.note ?? '' };
  });
}

export function cellsToRuns(cells: Cell[]): Run[] {
  const runs: Run[] = [];
  for (const cell of cells) {
    const end = fromMinutes(toMinutes(cell.time) + SLOT_MINUTES);
    const last = runs[runs.length - 1];
    if (cell.status === null) continue;
    if (last && last.end === cell.time && last.status === cell.status && last.note === cell.note) {
      last.end = end;
    } else {
      runs.push({ start: cell.time, end, status: cell.status, note: cell.note });
    }
  }
  return runs;
}

// Dostępny przedział krótszy niż 60 minut nie pozwoliłby na żadną rezerwację.
export function validateRuns(runs: Run[]): string | null {
  const tooShort = runs.find(
    (r) => r.status === 'AVAILABLE' && toMinutes(r.end) - toMinutes(r.start) < MIN_RESERVATION_MINUTES,
  );
  return tooShort
    ? `Przedział dostępny ${tooShort.start}–${tooShort.end} jest krótszy niż ${MIN_RESERVATION_MINUTES} minut.`
    : null;
}

export function runsToSlots(runs: Run[], date: string): AvailabilitySlot[] {
  return runs.map((r) => ({
    startsAt: toWarsawIso(date, r.start),
    endsAt: toWarsawIso(date, r.end),
    status: r.status,
    ...(r.note ? { note: r.note } : {}),
  }));
}

// Ustawia status komórkom w przedziale [start, end). Zwraca nową tablicę.
export function markRange(cells: Cell[], start: string, end: string, status: AvailabilityStatus | null, note = ''): Cell[] {
  const from = toMinutes(start);
  const to = toMinutes(end);
  return cells.map((c) => {
    const m = toMinutes(c.time);
    return m >= from && m + SLOT_MINUTES <= to ? { ...c, status, note: status === 'UNAVAILABLE' ? note : '' } : c;
  });
}

// Indeksy [start, end] ciągłego bloku (ten sam status i notatka), do którego należy komórka `index`.
export function blockAt(cells: Cell[], index: number): { start: number; end: number } | null {
  const cell = cells[index];
  if (!cell?.status) return null;
  const same = (c: Cell | undefined) => c !== undefined && c.status === cell.status && c.note === cell.note;
  let start = index;
  let end = index;
  while (same(cells[start - 1])) start--;
  while (same(cells[end + 1])) end++;
  return { start, end };
}

// Przesuwa blok komórek [start, start + length) tak, by zaczynał się w `to`.
// Stare miejsce zostaje nieustawione, nowe nadpisuje to, co tam było.
export function moveBlock(cells: Cell[], start: number, length: number, to: number): Cell[] {
  const { status, note } = cells[start];
  const target = Math.max(0, Math.min(to, cells.length - length));
  return cells.map((c, i) => {
    if (i >= target && i < target + length) return { ...c, status, note };
    if (i >= start && i < start + length) return { ...c, status: null, note: '' };
    return c;
  });
}

// Dostępne „resztki” krótsze niż 60 minut (np. po zablokowaniu lekcji) zamienia na nieustawione,
// bo i tak nie dałoby się ich zarezerwować.
export function clearShortAvailable(cells: Cell[]): Cell[] {
  let result = cells;
  for (const run of cellsToRuns(cells)) {
    if (run.status === 'AVAILABLE' && toMinutes(run.end) - toMinutes(run.start) < MIN_RESERVATION_MINUTES) {
      result = markRange(result, run.start, run.end, null);
    }
  }
  return result;
}

// Walidacja przedziału godzin (np. serii firmowej): krok 30 min i co najmniej 60 min.
export function validateTimeRange(start: string, end: string): string | null {
  if (!isOnGrid(start) || !isOnGrid(end)) return 'Godziny muszą być zgodne z krokiem 30 minut.';
  if (toMinutes(end) <= toMinutes(start)) return 'Godzina zakończenia musi być późniejsza niż rozpoczęcia.';
  if (toMinutes(end) - toMinutes(start) < MIN_RESERVATION_MINUTES) {
    return `Rezerwacja musi trwać co najmniej ${MIN_RESERVATION_MINUTES} minut.`;
  }
  return null;
}
