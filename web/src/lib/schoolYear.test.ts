import { describe, expect, it } from 'vitest';
import { clampToToday, schoolYearPeriods } from './schoolYear';
import { validateLessonTimes } from './lessonPlan';

describe('schoolYearPeriods', () => {
  it('w grudniu zwraca bieżący rok szkolny', () => {
    const [sem1, sem2, year] = schoolYearPeriods('2026-12-10');
    expect(sem1).toMatchObject({ from: '2026-09-01', to: '2027-01-31' });
    expect(sem2).toMatchObject({ from: '2027-02-01', to: '2027-06-25' }); // ostatni piątek czerwca 2027
    expect(year).toMatchObject({ from: '2026-09-01', to: '2027-06-25', label: 'Cały rok szkolny 2026/2027' });
  });

  it('w marcu zwraca rok rozpoczęty poprzedniej jesieni', () => {
    expect(schoolYearPeriods('2027-03-15')[2]).toMatchObject({ from: '2026-09-01' });
  });

  it('w wakacje zwraca nadchodzący rok szkolny', () => {
    expect(schoolYearPeriods('2027-07-20')[2]).toMatchObject({ from: '2027-09-01', to: '2028-06-30' });
  });
});

describe('clampToToday', () => {
  const period = { id: 'sem1' as const, label: '', from: '2026-09-01', to: '2027-01-31' };

  it('zaczyna od dziś, jeśli okres już trwa', () => {
    expect(clampToToday(period, '2026-12-10')).toEqual({ from: '2026-12-10', to: '2027-01-31' });
  });

  it('zwraca null dla okresu, który minął', () => {
    expect(clampToToday(period, '2027-03-01')).toBeNull();
  });
});

describe('validateLessonTimes', () => {
  it('akceptuje poprawne godziny', () => {
    expect(validateLessonTimes('08:00', '08:45')).toBeNull();
  });

  it('odrzuca puste i odwrócone godziny', () => {
    expect(validateLessonTimes('', '08:45')).toMatch(/GG:MM/);
    expect(validateLessonTimes('09:00', '08:45')).toMatch(/późniejsza/);
  });
});
