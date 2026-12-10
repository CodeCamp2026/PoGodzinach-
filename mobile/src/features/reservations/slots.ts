// Siatka 30-minutowa dla jednego dnia — czyste funkcje bez UI.
import type { AvailabilitySlot, Reservation } from '@/api/types';

import { addDays, startOfDay } from './format';

export const SLOT_MINUTES = 30;
export const MIN_SLOTS = 2; // 60 minut

export type SlotState = 'free' | 'unavailable' | 'taken';

export type Slot = {
  start: Date;
  end: Date;
  state: SlotState;
};

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && aEnd > bStart;
}

/**
 * 30-minutowe sloty dnia `day`.
 * - brak przedziału AVAILABLE pokrywającego slot = `unavailable` (obiekt zamknięty),
 * - UNAVAILABLE wygrywa z AVAILABLE,
 * - nakładająca się rezerwacja CONFIRMED = `taken`,
 * - slot, który już się zaczął = `unavailable`.
 * Puste sloty na początku i końcu dnia są obcinane; dzień bez dostępności zwraca [].
 */
export function buildDaySlots(
  availability: AvailabilitySlot[],
  reservations: Reservation[],
  day: Date,
  now: Date = new Date(),
): Slot[] {
  const ranges = availability.map((a) => ({ status: a.status, start: new Date(a.startsAt), end: new Date(a.endsAt) }));
  const taken = reservations
    .filter((r) => r.status === 'CONFIRMED')
    .map((r) => ({ start: new Date(r.startsAt), end: new Date(r.endsAt) }));

  const slots: Slot[] = [];
  const dayEnd = addDays(day, 1);
  // Kolejne sloty liczone od północy w czasie lokalnym (poprawne także w dni zmiany czasu).
  for (let t = startOfDay(day); t < dayEnd; t = new Date(t.getTime() + SLOT_MINUTES * 60 * 1000)) {
    const start = t;
    const end = new Date(t.getTime() + SLOT_MINUTES * 60 * 1000);
    const available = ranges.some((r) => r.status === 'AVAILABLE' && r.start <= start && r.end >= end);
    const blocked = ranges.some((r) => r.status === 'UNAVAILABLE' && overlaps(start, end, r.start, r.end));
    let state: SlotState = 'free';
    if (!available || blocked || start < now) state = 'unavailable';
    else if (taken.some((r) => overlaps(start, end, r.start, r.end))) state = 'taken';
    slots.push({ start, end, state });
  }

  // Obcinamy zamknięte godziny przed pierwszym i po ostatnim slocie objętym dostępnością.
  const isOpen = (s: Slot) => ranges.some((r) => r.status === 'AVAILABLE' && r.start <= s.start && r.end >= s.end);
  const first = slots.findIndex(isOpen);
  if (first === -1) return [];
  let last = slots.length - 1;
  while (!isOpen(slots[last])) last--;
  return slots.slice(first, last + 1);
}

/** Wybór jest poprawny, gdy obejmuje co najmniej 2 kolejne sloty i wszystkie są wolne. */
export function isValidSelection(slots: Slot[], startIndex: number | null, endIndex: number | null): boolean {
  if (startIndex === null || endIndex === null) return false;
  if (startIndex < 0 || endIndex >= slots.length || endIndex < startIndex) return false;
  if (endIndex - startIndex + 1 < MIN_SLOTS) return false;
  for (let i = startIndex; i <= endIndex; i++) {
    if (slots[i].state !== 'free') return false;
  }
  return true;
}
