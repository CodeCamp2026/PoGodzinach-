import { describe, expect, it } from 'vitest';
import { applyLessonPlan, LESSON_PLAN_TEMPLATE, parseLessonPlan } from './lessonPlan';
import { gridTimes, markRange, type Cell } from './time';

describe('parseLessonPlan', () => {
  it('czyta szablon z nagłówkiem', () => {
    const { lessons, errors } = parseLessonPlan(LESSON_PLAN_TEMPLATE);
    expect(errors).toEqual([]);
    expect(lessons).toHaveLength(4);
    expect(lessons[0]).toEqual({ line: 2, weekday: 1, start: '08:00', end: '08:45', label: 'WF 1a' });
  });

  it('akceptuje przecinki, numery dni, kropkę w godzinie i BOM', () => {
    const { lessons, errors } = parseLessonPlan('﻿3,8.00,8.45,WF\n5,14:00,15:00');
    expect(errors).toEqual([]);
    expect(lessons.map((l) => [l.weekday, l.start, l.end, l.label])).toEqual([
      [3, '08:00', '08:45', 'WF'],
      [5, '14:00', '15:00', ''],
    ]);
  });

  it('zgłasza błędne wiersze z numerem linii', () => {
    const { lessons, errors } = parseLessonPlan('pon;08:00;08:45\nxyz;08:00;09:00\nwt;9:00;8:00\nśr;25:00;26:00');
    expect(lessons).toHaveLength(1);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4]);
  });
});

describe('applyLessonPlan', () => {
  const times = gridTimes('08:00', '18:00');
  const monday = '2027-01-11';
  const tuesday = '2027-01-12';
  const empty = (): Cell[] => times.map((time) => ({ time, status: null, note: '' }));
  const statusAt = (cells: Cell[], time: string) => cells.find((c) => c.time === time)?.status;

  it('blokuje lekcję zaokrągloną do siatki 30 min tylko w pasujący dzień tygodnia', () => {
    const { lessons } = parseLessonPlan('pon;08:00;08:45;WF 1a');
    const { days } = applyLessonPlan(lessons, [monday, tuesday], empty, () => false);
    expect(days.map((d) => d.date)).toEqual([monday]);
    expect(statusAt(days[0].cells, '08:00')).toBe('UNAVAILABLE');
    expect(statusAt(days[0].cells, '08:30')).toBe('UNAVAILABLE');
    expect(statusAt(days[0].cells, '09:00')).toBeNull();
    expect(days[0].cells[0].note).toBe('WF 1a');
  });

  it('nie blokuje zarezerwowanych komórek i zgłasza konflikt', () => {
    const { lessons } = parseLessonPlan('pon;14:00;15:00;SKS');
    const { days, conflicts } = applyLessonPlan(lessons, [monday], empty, (_d, time) => time === '14:30');
    expect(conflicts).toEqual([{ date: monday, start: '14:00', end: '15:00', label: 'SKS' }]);
    expect(statusAt(days[0].cells, '14:00')).toBe('UNAVAILABLE');
    expect(statusAt(days[0].cells, '14:30')).toBeNull();
  });

  it('czyści dostępne resztki krótsze niż 60 minut', () => {
    const available = () => markRange(empty(), '14:00', '16:00', 'AVAILABLE');
    const { lessons } = parseLessonPlan('pon;14:00;15:20;SKS');
    const { days } = applyLessonPlan(lessons, [monday], available, () => false);
    expect(statusAt(days[0].cells, '15:00')).toBe('UNAVAILABLE');
    expect(statusAt(days[0].cells, '15:30')).toBeNull();
  });

  it('pomija dni bez zmian', () => {
    const blocked = () => markRange(empty(), '08:00', '09:00', 'UNAVAILABLE', 'WF');
    const { lessons } = parseLessonPlan('pon;08:00;09:00;WF');
    expect(applyLessonPlan(lessons, [monday], blocked, () => false).days).toEqual([]);
  });
});
