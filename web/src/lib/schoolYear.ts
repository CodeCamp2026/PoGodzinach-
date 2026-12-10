// Okresy roku szkolnego do szybkiego wyboru zakresu planu lekcji.
import { addDays, formatDate, isoWeekday } from './time';

// Rok szkolny: od 1 września do ostatniego piątku czerwca.
// Początek II semestru zależy od szkoły i ferii — 1 lutego to wartość robocza do potwierdzenia.
export const SECOND_SEMESTER_START = '02-01';

export interface Period {
  id: 'sem1' | 'sem2' | 'year';
  label: string;
  from: string;
  to: string;
}

function lastFridayOfJune(year: number): string {
  let date = `${year}-06-30`;
  while (isoWeekday(date) !== 5) date = addDays(date, -1);
  return date;
}

// Bieżący rok szkolny; w lipcu i sierpniu — nadchodzący.
export function schoolYearPeriods(today: string): Period[] {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const startYear = month >= 7 ? year : year - 1;
  const start = `${startYear}-09-01`;
  const end = lastFridayOfJune(startYear + 1);
  const sem2Start = `${startYear + 1}-${SECOND_SEMESTER_START}`;
  const name = `${startYear}/${startYear + 1}`;
  return [
    { id: 'sem1', label: `I semestr ${name}`, from: start, to: addDays(sem2Start, -1) },
    { id: 'sem2', label: `II semestr ${name}`, from: sem2Start, to: end },
    { id: 'year', label: `Cały rok szkolny ${name}`, from: start, to: end },
  ];
}

// Plan nakładamy tylko od dziś — nie zmieniamy przeszłych dni. null = okres już minął.
export function clampToToday(period: Period, today: string): { from: string; to: string } | null {
  if (period.to < today) return null;
  return { from: period.from < today ? today : period.from, to: period.to };
}

export const formatPeriod = (from: string, to: string) => `${formatDate(from)} – ${formatDate(to)}`;
