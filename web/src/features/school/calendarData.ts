// Wspólne dla kalendarza tygodniowego i importu planu lekcji.
import * as api from '../../api/endpoints';
import { CALENDAR_END, CALENDAR_START } from '../../config';
import { cellsToRuns, fromMinutes, gridTimes, runsToSlots, SLOT_MINUTES, toMinutes, toWarsawIso, type Cell } from '../../lib/time';
import type { Reservation } from '../../types';

export const TIMES = gridTimes(CALENDAR_START, CALENDAR_END);

const overlaps = (aStart: string, aEnd: string, bStart: string, bEnd: string) =>
  new Date(aStart) < new Date(bEnd) && new Date(bStart) < new Date(aEnd);

export function isCellReserved(reservations: Reservation[], date: string, time: string): boolean {
  const start = toWarsawIso(date, time);
  const end = toWarsawIso(date, fromMinutes(toMinutes(time) + SLOT_MINUTES));
  return reservations.some((r) => overlaps(r.startsAt, r.endsAt, start, end));
}

// Zapis jednego dnia: zastępuje przedziały obiektu w godzinach kalendarza.
export async function saveDay(schoolId: string, facilityId: string, date: string, cells: Cell[]) {
  await api.saveAvailability(schoolId, facilityId, {
    from: toWarsawIso(date, CALENDAR_START),
    to: toWarsawIso(date, CALENDAR_END),
    slots: runsToSlots(cellsToRuns(cells), date),
  });
}

const PARALLEL_SAVES = 6;

// Zapis wielu dni (np. plan lekcji na cały rok) — po kilka żądań równolegle.
export async function saveDays(
  schoolId: string,
  facilityId: string,
  days: { date: string; cells: Cell[] }[],
  onProgress?: (saved: number) => void,
) {
  for (let i = 0; i < days.length; i += PARALLEL_SAVES) {
    const batch = days.slice(i, i + PARALLEL_SAVES);
    await Promise.all(batch.map((d) => saveDay(schoolId, facilityId, d.date, d.cells)));
    onProgress?.(i + batch.length);
  }
}
