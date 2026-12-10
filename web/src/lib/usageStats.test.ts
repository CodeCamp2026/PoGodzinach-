import { describe, expect, it } from 'vitest';
import { toWarsawIso } from './time';
import {
  bucketKeys,
  computeUsageStats,
  periodLabel,
  periodRange,
  shiftPeriod,
  statsRange,
  utilization,
} from './usageStats';
import type { AvailabilityStatus, Facility, Reservation, ReservationStatus, ReservationType } from '../types';

const facility = (id: string, schoolId = 's'): Facility => ({
  id, schoolId, name: id, type: 'GYM', description: null, capacity: null, latitude: null, longitude: null, isActive: true,
});

const slot = (facilityId: string, date: string, start: string, end: string, status: AvailabilityStatus = 'AVAILABLE') => ({
  facilityId, startsAt: toWarsawIso(date, start), endsAt: toWarsawIso(date, end), status,
});

let n = 0;
const reservation = (
  facilityId: string, date: string, start: string, end: string,
  { status = 'CONFIRMED' as ReservationStatus, type = 'INDIVIDUAL' as ReservationType, participants = 1 } = {},
): Reservation => ({
  id: `r${n++}`, facilityId, facilityName: facilityId, type, startsAt: toWarsawIso(date, start), endsAt: toWarsawIso(date, end),
  participantsCount: participants, price: '0.00', status, ownerName: null, companyName: null,
});

const base = { bucket: 'day' as const, schools: [{ id: 's', name: 'Szkoła', address: '', latitude: null, longitude: null }] };

describe('computeUsageStats', () => {
  it('liczy udostępnione i zarezerwowane minuty oraz wykorzystanie', () => {
    const stats = computeUsageStats({
      ...base, from: '2026-03-02', to: '2026-03-02', facilities: [facility('f')],
      slots: [slot('f', '2026-03-02', '16:00', '20:00')],
      reservations: [reservation('f', '2026-03-02', '16:00', '17:00'), reservation('f', '2026-03-02', '18:00', '19:30', { type: 'GROUP', participants: 8 })],
    });
    expect(stats.totals).toEqual({ availableMinutes: 240, reservedMinutes: 150, reservations: 2, participants: 9, cancelled: 0 });
    expect(stats.byType).toEqual({ INDIVIDUAL: 1, GROUP: 1, COMPANY: 0 });
    expect(stats.facilities[0]).toMatchObject({ availableMinutes: 240, reservedMinutes: 150, reservations: 2, schoolName: 'Szkoła' });
    expect(utilization(stats.totals.reservedMinutes, stats.totals.availableMinutes)).toBeCloseTo(0.625);
  });

  it('pomija anulowane rezerwacje i przedziały UNAVAILABLE', () => {
    const stats = computeUsageStats({
      ...base, from: '2026-03-02', to: '2026-03-02', facilities: [facility('f')],
      slots: [slot('f', '2026-03-02', '16:00', '18:00'), slot('f', '2026-03-02', '18:00', '19:00', 'UNAVAILABLE')],
      reservations: [reservation('f', '2026-03-02', '16:00', '17:00', { status: 'CANCELLED' })],
    });
    expect(stats.totals).toMatchObject({ availableMinutes: 120, reservedMinutes: 0, reservations: 0, cancelled: 1 });
  });

  it('część rezerwacji poza godzinami AVAILABLE nie zawyża wykorzystania', () => {
    const stats = computeUsageStats({
      ...base, from: '2026-03-02', to: '2026-03-02', facilities: [facility('f')],
      slots: [slot('f', '2026-03-02', '16:00', '17:00'), slot('f', '2026-03-02', '18:00', '19:00')],
      reservations: [reservation('f', '2026-03-02', '15:00', '19:30')],
    });
    expect(stats.totals.reservedMinutes).toBe(120);
    expect(stats.totals.reservedMinutes).toBeLessThanOrEqual(stats.totals.availableMinutes);
  });

  it('bierze tylko dane z zakresu dat i z podanych obiektów', () => {
    const stats = computeUsageStats({
      ...base, from: '2026-03-02', to: '2026-03-02', facilities: [facility('f')],
      slots: [slot('f', '2026-03-01', '16:00', '18:00'), slot('f', '2026-03-03', '16:00', '18:00'), slot('inny', '2026-03-02', '16:00', '18:00')],
      reservations: [reservation('f', '2026-03-03', '16:00', '17:00'), reservation('inny', '2026-03-02', '16:00', '17:00')],
    });
    expect(stats.totals).toMatchObject({ availableMinutes: 0, reservedMinutes: 0, reservations: 0 });
    expect(utilization(0, 0)).toBeNull();
  });

  it('grupuje po dniach albo po miesiącach', () => {
    const input = {
      ...base, from: '2026-03-01', to: '2026-04-30', facilities: [facility('f')],
      slots: [slot('f', '2026-03-02', '16:00', '18:00'), slot('f', '2026-03-05', '16:00', '17:00'), slot('f', '2026-04-01', '16:00', '18:00')],
      reservations: [reservation('f', '2026-03-05', '16:00', '17:00')],
    };
    expect(computeUsageStats(input).buckets.map((b) => b.key)).toEqual(['2026-03-02', '2026-03-05', '2026-04-01']);
    expect(computeUsageStats({ ...input, bucket: 'month' }).buckets).toEqual([
      { key: '2026-03', availableMinutes: 180, reservedMinutes: 60 },
      { key: '2026-04', availableMinutes: 120, reservedMinutes: 0 },
    ]);
  });
});

describe('okresy', () => {
  it('zakres miesiąca uwzględnia lata przestępne', () => {
    expect(periodRange({ kind: 'month', year: 2028, month: 2 })).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(periodRange({ kind: 'year', year: 2026, month: 1 })).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('przesuwa miesiąc przez granicę roku', () => {
    expect(shiftPeriod({ kind: 'month', year: 2026, month: 1 }, -1)).toMatchObject({ year: 2025, month: 12 });
    expect(shiftPeriod({ kind: 'month', year: 2026, month: 12 }, 1)).toMatchObject({ year: 2027, month: 1 });
  });

  it('bieżący okres liczy do dziś, przyszły nie ma statystyk', () => {
    const p = { kind: 'month' as const, year: 2026, month: 12 };
    expect(statsRange(p, '2026-12-10')).toEqual({ from: '2026-12-01', to: '2026-12-10', partial: true });
    expect(statsRange(p, '2027-01-05')).toEqual({ from: '2026-12-01', to: '2026-12-31', partial: false });
    expect(statsRange(p, '2026-11-30')).toBeNull();
  });

  it('etykiety i klucze słupków', () => {
    expect(periodLabel({ kind: 'month', year: 2026, month: 12 })).toBe('Grudzień 2026');
    expect(bucketKeys({ kind: 'month', year: 2026, month: 2 })).toHaveLength(28);
    expect(bucketKeys({ kind: 'year', year: 2026, month: 1 })[11]).toBe('2026-12');
  });
});
