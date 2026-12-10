// Import planu lekcji z pliku CSV i zamiana lekcji na blokady UNAVAILABLE.
// Plan nie jest nigdzie przechowywany — po zatwierdzeniu zostają zwykłe przedziały dostępności.
//
// Format (jedna lekcja w wierszu, separator ; , lub tabulator, nagłówek opcjonalny):
//   dzień;od;do;opis
//   pon;08:00;08:45;WF 1a
// Dzień: nazwa (pon, poniedziałek, wt, …) albo numer 1–7 (1 = poniedziałek).
import { ceilToGrid, clearShortAvailable, floorToGrid, isoWeekday, toMinutes, type Cell } from './time';

export interface Lesson {
  line: number;
  weekday: number;
  start: string;
  end: string;
  label: string;
}

export interface ParseError {
  line: number;
  message: string;
}

export const LESSON_PLAN_TEMPLATE = [
  'dzień;od;do;opis',
  'pon;08:00;08:45;WF 1a',
  'pon;08:55;09:40;WF 2b',
  'wt;14:00;15:30;SKS',
  'śr;12:45;13:30;WF 3c',
].join('\n');

const DAYS: Record<string, number> = {
  pon: 1, poniedzialek: 1, poniedziałek: 1,
  wt: 2, wto: 2, wtorek: 2,
  sr: 3, śr: 3, sro: 3, śro: 3, sroda: 3, środa: 3,
  czw: 4, czwartek: 4,
  pt: 5, pia: 5, pią: 5, piatek: 5, piątek: 5,
  sob: 6, sobota: 6,
  nd: 7, ndz: 7, nie: 7, niedz: 7, niedziela: 7,
};

function parseDay(value: string): number | null {
  const v = value.trim().toLowerCase().replace(/\.$/, '');
  if (/^[1-7]$/.test(v)) return Number(v);
  return DAYS[v] ?? null;
}

function parseTime(value: string): string | null {
  const match = /^(\d{1,2})[:.](\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) return null;
  return `${String(h).padStart(2, '0')}:${match[2]}`;
}

function splitLine(line: string): string[] {
  const separator = line.includes(';') ? ';' : line.includes('\t') ? '\t' : ',';
  return line.split(separator).map((f) => f.trim().replace(/^"(.*)"$/, '$1'));
}

// Wspólna walidacja godzin lekcji — dla pliku CSV i ręcznie wpisanego planu.
export function validateLessonTimes(start: string, end: string): string | null {
  if (!parseTime(start) || !parseTime(end)) return 'Godziny muszą mieć format GG:MM, np. 08:45.';
  if (toMinutes(end) <= toMinutes(start)) return 'Godzina końca musi być późniejsza niż początku.';
  return null;
}

export function parseLessonPlan(text: string): { lessons: Lesson[]; errors: ParseError[] } {
  const lessons: Lesson[] = [];
  const errors: ParseError[] = [];
  const lines = text.replace(/^﻿/, '').split(/\r?\n/);

  lines.forEach((raw, i) => {
    const line = i + 1;
    if (!raw.trim()) return;
    const [day = '', from = '', to = '', ...rest] = splitLine(raw);
    const weekday = parseDay(day);

    // Pierwszy wiersz, który nie zaczyna się od dnia, traktujemy jako nagłówek.
    if (weekday === null && lessons.length === 0 && errors.length === 0 && /dzie|day/i.test(day)) return;

    if (weekday === null) return errors.push({ line, message: `Nieznany dzień tygodnia: „${day}”.` });
    const timeError = validateLessonTimes(from, to);
    if (timeError) return errors.push({ line, message: timeError });
    lessons.push({ line, weekday, start: parseTime(from)!, end: parseTime(to)!, label: rest.join(' ').trim() });
  });

  return { lessons, errors };
}

export interface PlanConflict {
  date: string;
  start: string;
  end: string;
  label: string;
}

export interface PlanDay {
  date: string;
  cells: Cell[];
}

export const DEFAULT_LESSON_NOTE = 'Lekcje';

// Nakłada lekcje na dni z zakresu. `cellsFor` daje obecny stan dnia, `isReserved` mówi,
// czy komórka jest zajęta przez potwierdzoną rezerwację — takich nie blokujemy (konflikt do decyzji dyrektora).
export function applyLessonPlan(
  lessons: Lesson[],
  dates: string[],
  cellsFor: (date: string) => Cell[],
  isReserved: (date: string, time: string) => boolean,
): { days: PlanDay[]; conflicts: PlanConflict[] } {
  const days: PlanDay[] = [];
  const conflicts: PlanConflict[] = [];

  for (const date of dates) {
    const dayLessons = lessons.filter((l) => l.weekday === isoWeekday(date));
    if (dayLessons.length === 0) continue;

    const original = cellsFor(date);
    let cells = original;
    for (const lesson of dayLessons) {
      const start = toMinutes(floorToGrid(lesson.start));
      const end = toMinutes(ceilToGrid(lesson.end));
      const inLesson = (c: Cell) => toMinutes(c.time) >= start && toMinutes(c.time) < end;
      if (cells.some((c) => inLesson(c) && isReserved(date, c.time))) {
        conflicts.push({ date, start: lesson.start, end: lesson.end, label: lesson.label });
      }
      const note = lesson.label || DEFAULT_LESSON_NOTE;
      cells = cells.map((c) =>
        inLesson(c) && !isReserved(date, c.time) ? { ...c, status: 'UNAVAILABLE' as const, note } : c,
      );
    }
    cells = clearShortAvailable(cells);

    const changed = cells.some((c, i) => c.status !== original[i].status || c.note !== original[i].note);
    if (changed) days.push({ date, cells });
  }

  return { days, conflicts };
}
