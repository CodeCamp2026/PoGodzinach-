import { useEffect, useState } from 'react';
import { errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { plural } from '../../lib/form';
import {
  applyLessonPlan,
  LESSON_PLAN_TEMPLATE,
  parseLessonPlan,
  validateLessonTimes,
  type Lesson,
  type ParseError,
  type PlanConflict,
  type PlanDay,
} from '../../lib/lessonPlan';
import { clampToToday, formatPeriod, schoolYearPeriods } from '../../lib/schoolYear';
import { addDays, formatDate, slotsToCells, todayInWarsaw, toWarsawIso, WEEKDAY_NAMES } from '../../lib/time';
import type { Facility } from '../../types';
import { isCellReserved, saveDays, TIMES } from './calendarData';

const MAX_DAYS = 366;

interface Row {
  id: number;
  weekday: number;
  start: string;
  end: string;
  label: string;
}

interface Preview {
  days: PlanDay[];
  conflicts: PlanConflict[];
}

let nextRowId = 1;
const newRow = (r: Omit<Row, 'id'>): Row => ({ id: nextRowId++, ...r });

// Wersja robocza planu jest trzymana w przeglądarce, osobno dla każdego obiektu,
// żeby można ją było nałożyć na kolejny semestr bez wpisywania od nowa.
const draftKey = (facilityId: string) => `pgd.lessonPlan.${facilityId}`;

function loadDraft(facilityId: string): Row[] {
  try {
    const saved = JSON.parse(localStorage.getItem(draftKey(facilityId)) ?? '[]') as Omit<Row, 'id'>[];
    return saved.map(newRow);
  } catch {
    return [];
  }
}

function downloadTemplate() {
  const blob = new Blob(['﻿' + LESSON_PLAN_TEMPLATE + '\n'], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'plan-lekcji-szablon.csv';
  a.click();
  URL.revokeObjectURL(url);
}

const rowError = (r: Row) => validateLessonTimes(r.start, r.end);

// Plan lekcji: tygodniowy plan (ręcznie lub z CSV) → okres (semestr/rok) → podgląd →
// po zatwierdzeniu godziny lekcji stają się UNAVAILABLE.
export function LessonPlanEditor({
  schoolId,
  facilities,
  defaultFacilityId,
  onClose,
  onApplied,
}: {
  schoolId: string;
  facilities: Facility[];
  defaultFacilityId: string;
  onClose: () => void;
  onApplied: (message: string) => void;
}) {
  const today = todayInWarsaw();
  const periods = schoolYearPeriods(today);
  const [facilityId, setFacilityId] = useState(defaultFacilityId);
  const [rows, setRows] = useState<Row[]>(() => loadDraft(defaultFacilityId));
  const [parseErrors, setParseErrors] = useState<ParseError[]>([]);
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(clampToToday(periods[0], today)?.to ?? addDays(today, 120));
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(draftKey(facilityId), JSON.stringify(rows.map(({ id: _id, ...r }) => r)));
  }, [rows, facilityId]);

  function changeFacility(id: string) {
    setFacilityId(id);
    setRows(loadDraft(id));
    setParseErrors([]);
    setPreview(null);
  }

  function updateRow(id: number, patch: Partial<Row>) {
    setRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    setPreview(null);
  }

  function addRow() {
    const last = rows[rows.length - 1];
    setRows([...rows, newRow({ weekday: last?.weekday ?? 1, start: last?.end ?? '08:00', end: '', label: last?.label ?? '' })]);
    setPreview(null);
  }

  function removeRow(id: number) {
    setRows(rows.filter((r) => r.id !== id));
    setPreview(null);
  }

  function clearRows() {
    if (rows.length > 0 && !confirm('Usunąć wszystkie lekcje z planu?')) return;
    setRows([]);
    setParseErrors([]);
    setPreview(null);
  }

  function sortRows() {
    setRows([...rows].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start)));
  }

  async function handleFile(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const result = parseLessonPlan(await file.text());
    setParseErrors(result.errors);
    setRows([...rows, ...result.lessons.map((l) => newRow({ weekday: l.weekday, start: l.start, end: l.end, label: l.label }))]);
    setPreview(null);
    if (result.lessons.length === 0 && result.errors.length === 0) setError('Plik jest pusty.');
  }

  function choosePeriod(range: { from: string; to: string }) {
    setFrom(range.from);
    setTo(range.to);
    setPreview(null);
  }

  async function handlePreview() {
    const invalid = rows.findIndex((r) => rowError(r) !== null);
    if (invalid >= 0) return setError(`Lekcja nr ${invalid + 1}: ${rowError(rows[invalid])}`);
    if (to < from) return setError('Data końcowa nie może być wcześniejsza niż początkowa.');
    const dates: string[] = [];
    for (let d = from; d <= to && dates.length < MAX_DAYS; d = addDays(d, 1)) dates.push(d);

    const lessons: Lesson[] = rows.map((r, i) => ({ line: i + 1, weekday: r.weekday, start: r.start, end: r.end, label: r.label.trim() }));
    setError(null);
    setBusy('Sprawdzanie kalendarza…');
    try {
      const rangeFrom = toWarsawIso(from, '00:00');
      const rangeTo = toWarsawIso(addDays(dates[dates.length - 1], 1), '00:00');
      const [availability, reservations] = await Promise.all([
        api.getAvailability(facilityId, rangeFrom, rangeTo),
        api.listSchoolReservations(schoolId, { facilityId, from: rangeFrom, to: rangeTo }),
      ]);
      const confirmed = reservations.filter((r) => r.status === 'CONFIRMED');
      setPreview(
        applyLessonPlan(
          lessons,
          dates,
          (date) => slotsToCells(availability.slots, date, TIMES),
          (date, time) => isCellReserved(confirmed, date, time),
        ),
      );
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  async function handleApply() {
    if (!preview) return;
    setError(null);
    try {
      setBusy('Zapisywanie…');
      await saveDays(schoolId, facilityId, preview.days, (saved) => setBusy(`Zapisywanie ${saved}/${preview.days.length}…`));
      const facilityName = facilities.find((f) => f.id === facilityId)?.name ?? '';
      onApplied(
        `Plan lekcji nałożony na ${formatPeriod(from, to)} (${facilityName}): zablokowano godziny lekcji w ${plural(preview.days.length, 'dniu', 'dniach', 'dniach')}.`,
      );
    } catch (e) {
      setError(`${errorMessage(e)} Część dni mogła zostać zapisana — sprawdź kalendarz.`);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="card import-card">
      <div className="section-header">
        <h3>Plan lekcji</h3>
        <label className="inline">
          Obiekt
          <select value={facilityId} onChange={(e) => changeFacility(e.target.value)}>
            {facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </label>
        <button type="button" className="btn-secondary" onClick={onClose}>Zamknij</button>
      </div>

      {/* Krok 1: tygodniowy plan */}
      <h4>1. Tygodniowy plan zajęć na obiekcie</h4>
      <p className="muted small">
        Wpisz lekcje ręcznie albo wczytaj plik CSV (<code>dzień;od;do;opis</code>,{' '}
        <button type="button" className="btn-link" onClick={downloadTemplate}>pobierz szablon</button>). Plan zapisuje się w
        tej przeglądarce dla wybranego obiektu.
      </p>
      <table className="compact plan-table">
        <thead>
          <tr>
            <th>Dzień</th>
            <th>Od</th>
            <th>Do</th>
            <th>Opis (np. klasa)</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="muted">Brak lekcji — dodaj pierwszą albo wczytaj plik.</td>
            </tr>
          )}
          {rows.map((r) => {
            const err = r.start && r.end ? rowError(r) : null;
            return (
              <tr key={r.id} className={err ? 'row-error' : ''}>
                <td>
                  <select value={r.weekday} onChange={(e) => updateRow(r.id, { weekday: Number(e.target.value) })}>
                    {WEEKDAY_NAMES.slice(1).map((name, i) => <option key={name} value={i + 1}>{name}</option>)}
                  </select>
                </td>
                <td><input type="time" value={r.start} onChange={(e) => updateRow(r.id, { start: e.target.value })} /></td>
                <td><input type="time" value={r.end} onChange={(e) => updateRow(r.id, { end: e.target.value })} /></td>
                <td>
                  <input value={r.label} onChange={(e) => updateRow(r.id, { label: e.target.value })} placeholder="WF 1a" />
                  {err && <div className="conflicts small">{err}</div>}
                </td>
                <td className="actions">
                  <button type="button" className="btn-icon" onClick={() => removeRow(r.id)} aria-label="Usuń lekcję" title="Usuń">×</button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="actions plan-actions">
        <button type="button" className="btn-secondary" onClick={addRow}>+ Dodaj lekcję</button>
        <label className="btn-secondary file-button">
          Wczytaj z pliku CSV
          <input type="file" accept=".csv,.txt,text/csv" onChange={(e) => handleFile(e.target)} hidden />
        </label>
        <button type="button" className="btn-secondary" onClick={sortRows} disabled={rows.length < 2}>Sortuj</button>
        <button type="button" className="btn-secondary" onClick={clearRows} disabled={rows.length === 0}>Wyczyść plan</button>
        <span className="muted">{plural(rows.length, 'lekcja', 'lekcje', 'lekcji')}</span>
      </div>
      {parseErrors.length > 0 && (
        <ul className="conflicts small">
          {parseErrors.map((e) => <li key={e.line}>Plik, wiersz {e.line}: {e.message}</li>)}
        </ul>
      )}

      {/* Krok 2: okres */}
      <h4>2. Na jaki okres przenieść plan</h4>
      <div className="period-buttons">
        {periods.map((p) => {
          const range = clampToToday(p, today);
          const active = range && range.from === from && range.to === to;
          return (
            <button
              key={p.id}
              type="button"
              className={active ? 'period active' : 'period'}
              disabled={!range}
              onClick={() => range && choosePeriod(range)}
            >
              <strong>{p.label}</strong>
              <small>{range ? formatPeriod(range.from, range.to) : 'okres minął'}</small>
            </button>
          );
        })}
      </div>
      <div className="form-grid period-custom">
        <label>
          Od
          <input type="date" value={from} min={today} onChange={(e) => e.target.value && choosePeriod({ from: e.target.value, to })} />
        </label>
        <label>
          Do
          <input type="date" value={to} min={from} onChange={(e) => e.target.value && choosePeriod({ from, to: e.target.value })} />
        </label>
      </div>
      <p className="muted small">Plan nakładamy od dziś — przeszłe dni zostają bez zmian.</p>

      {/* Krok 3: podgląd i zatwierdzenie */}
      {preview && (
        <div className="import-section notice-box">
          {preview.days.length === 0 ? (
            <p>Nic do zmiany — godziny lekcji są już zablokowane albo wypadają poza kalendarzem ({TIMES[0]}–22:00).</p>
          ) : (
            <p>
              Zostaną zablokowane godziny lekcji w <strong>{plural(preview.days.length, 'dniu', 'dniach', 'dniach')}</strong>{' '}
              (od {formatDate(preview.days[0].date)} do {formatDate(preview.days[preview.days.length - 1].date)}). Krótkie
              dostępne przerwy poniżej 60 minut zostaną wyczyszczone.
            </p>
          )}
          {preview.conflicts.length > 0 && (
            <div className="conflicts">
              Kolizje z rezerwacjami — te godziny pozostaną bez zmian:
              <ul>
                {preview.conflicts.map((c, i) => (
                  <li key={i}>{formatDate(c.date)} {c.start}–{c.end} {c.label}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <ErrorBox message={error} />
      <div className="actions">
        {!preview ? (
          <button type="button" onClick={handlePreview} disabled={rows.length === 0 || busy !== null}>
            {busy ?? '3. Pokaż podgląd zmian'}
          </button>
        ) : (
          <>
            <button type="button" className="btn-danger-solid" onClick={handleApply} disabled={preview.days.length === 0 || busy !== null}>
              {busy ?? 'Zatwierdź i zablokuj godziny lekcji'}
            </button>
            <button type="button" className="btn-secondary" onClick={() => setPreview(null)} disabled={busy !== null}>Wróć</button>
          </>
        )}
      </div>
    </div>
  );
}
