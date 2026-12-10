import { describe, expect, it } from 'vitest';
import {
  blockAt,
  cellsToRuns,
  moveBlock,
  gridTimes,
  isoWeekday,
  runsToSlots,
  slotsToCells,
  toWarsawIso,
  validateRuns,
  validateTimeRange,
  warsawParts,
  type Cell,
} from './time';

describe('siatka 30 minut', () => {
  it('generuje komórki co 30 minut bez godziny końcowej', () => {
    expect(gridTimes('14:00', '16:00')).toEqual(['14:00', '14:30', '15:00', '15:30']);
  });
});

describe('strefa Europe/Warsaw', () => {
  it('zimą ma offset +01:00, latem +02:00', () => {
    expect(toWarsawIso('2027-01-12', '16:00')).toBe('2027-01-12T16:00:00+01:00');
    expect(toWarsawIso('2027-07-12', '16:00')).toBe('2027-07-12T16:00:00+02:00');
  });

  it('odczytuje datę i godzinę lokalną z ISO w UTC', () => {
    expect(warsawParts('2027-01-12T15:00:00Z')).toEqual({ date: '2027-01-12', time: '16:00' });
  });

  it('liczy dzień tygodnia od poniedziałku = 1', () => {
    expect(isoWeekday('2027-01-11')).toBe(1); // poniedziałek
    expect(isoWeekday('2027-01-17')).toBe(7); // niedziela
  });
});

describe('przedziały dostępności', () => {
  const date = '2027-01-12';
  const times = gridTimes('14:00', '17:00');

  it('zamienia przedziały z API na komórki, nieustawione = null', () => {
    const cells = slotsToCells(
      [{ startsAt: toWarsawIso(date, '14:30'), endsAt: toWarsawIso(date, '15:30'), status: 'AVAILABLE' }],
      date,
      times,
    );
    expect(cells.map((c) => c.status)).toEqual([null, 'AVAILABLE', 'AVAILABLE', null, null, null]);
  });

  it('łączy sąsiednie komórki o tym samym statusie w jeden przedział', () => {
    const cells: Cell[] = [
      { time: '14:00', status: 'AVAILABLE', note: '' },
      { time: '14:30', status: 'AVAILABLE', note: '' },
      { time: '15:00', status: 'UNAVAILABLE', note: 'Zawody' },
      { time: '15:30', status: null, note: '' },
      { time: '16:00', status: 'AVAILABLE', note: '' },
      { time: '16:30', status: 'AVAILABLE', note: '' },
    ];
    expect(cellsToRuns(cells)).toEqual([
      { start: '14:00', end: '15:00', status: 'AVAILABLE', note: '' },
      { start: '15:00', end: '15:30', status: 'UNAVAILABLE', note: 'Zawody' },
      { start: '16:00', end: '17:00', status: 'AVAILABLE', note: '' },
    ]);
  });

  it('odrzuca dostępny przedział krótszy niż 60 minut', () => {
    expect(validateRuns([{ start: '14:00', end: '14:30', status: 'AVAILABLE', note: '' }])).toMatch(/60 minut/);
  });

  it('pozwala na krótką niedostępność', () => {
    expect(validateRuns([{ start: '14:00', end: '14:30', status: 'UNAVAILABLE', note: '' }])).toBeNull();
  });

  it('przedział -> komórki -> przedział daje to samo', () => {
    const slots = runsToSlots([{ start: '14:00', end: '15:00', status: 'AVAILABLE', note: '' }], date);
    expect(cellsToRuns(slotsToCells(slots, date, times))).toEqual([
      { start: '14:00', end: '15:00', status: 'AVAILABLE', note: '' },
    ]);
  });
});

describe('przesuwanie bloku', () => {
  const cells = (statuses: (string | null)[]): Cell[] =>
    statuses.map((s, i) => ({ time: String(i), status: s as Cell['status'], note: s === 'UNAVAILABLE' ? 'X' : '' }));
  const statuses = (c: Cell[]) => c.map((x) => x.status && x.status[0]);

  it('znajduje cały blok od dowolnej komórki', () => {
    const c = cells([null, 'AVAILABLE', 'AVAILABLE', 'UNAVAILABLE', null]);
    expect(blockAt(c, 2)).toEqual({ start: 1, end: 2 });
    expect(blockAt(c, 3)).toEqual({ start: 3, end: 3 });
    expect(blockAt(c, 0)).toBeNull();
  });

  it('przesuwa blok niżej i czyści stare miejsce', () => {
    const c = cells(['AVAILABLE', 'AVAILABLE', null, null, null]);
    expect(statuses(moveBlock(c, 0, 2, 2))).toEqual([null, null, 'A', 'A', null]);
  });

  it('przesuwa blok wyżej o jedną komórkę (nakładające się miejsca)', () => {
    const c = cells([null, null, 'UNAVAILABLE', 'UNAVAILABLE', null]);
    const moved = moveBlock(c, 2, 2, 1);
    expect(statuses(moved)).toEqual([null, 'U', 'U', null, null]);
    expect(moved[1].note).toBe('X');
  });

  it('nie wychodzi poza zakres dnia', () => {
    const c = cells([null, 'AVAILABLE', 'AVAILABLE', null]);
    expect(statuses(moveBlock(c, 1, 2, 10))).toEqual([null, null, 'A', 'A']);
    expect(statuses(moveBlock(c, 1, 2, -3))).toEqual(['A', 'A', null, null]);
  });
});

describe('walidacja przedziału godzin', () => {
  it('wymaga kroku 30 minut', () => {
    expect(validateTimeRange('18:15', '19:30')).toMatch(/30 minut/);
  });

  it('wymaga końca po początku', () => {
    expect(validateTimeRange('19:00', '18:00')).toMatch(/późniejsza/);
  });

  it('wymaga co najmniej 60 minut', () => {
    expect(validateTimeRange('18:00', '18:30')).toMatch(/60 minut/);
  });

  it('akceptuje poprawny przedział', () => {
    expect(validateTimeRange('18:00', '20:00')).toBeNull();
  });
});
