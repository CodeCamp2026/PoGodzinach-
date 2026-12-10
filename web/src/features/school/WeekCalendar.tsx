import { useEffect, useState } from 'react';
import { errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { plural } from '../../lib/form';
import { CALENDAR_END, CALENDAR_START } from '../../config';
import {
  addDays,
  blockAt,
  cellsToRuns,
  formatDate,
  fromMinutes,
  markRange,
  moveBlock,
  slotsToCells,
  SLOT_MINUTES,
  startOfWeek,
  todayInWarsaw,
  toMinutes,
  toWarsawIso,
  validateRuns,
  warsawParts,
  WEEKDAY_SHORT,
  type Cell,
} from '../../lib/time';
import { useLoad } from '../../lib/useLoad';
import type { AvailabilityStatus, Facility, Reservation } from '../../types';
import { isCellReserved, saveDays, TIMES } from './calendarData';
import { LessonPlanEditor } from './LessonPlanEditor';

const ROW_HEIGHT = 22; // px na komórkę 30 min — musi zgadzać się z --row-h w CSS

interface Selection {
  date: string;
  from: number; // indeks komórki
  to: number;
}

// Przesuwany blok: komórki [start, start + length) przenoszone tak, by zaczynały się w `to`.
interface Move {
  date: string;
  start: number;
  length: number;
  to: number;
}

const blockLabel = (cells: Cell[], start: number, length: number) =>
  `${cells[start].time}–${fromMinutes(toMinutes(cells[start + length - 1].time) + SLOT_MINUTES)}`;

// W-005: tygodniowy kalendarz dostępności (w stylu Proton Calendar).
// Przeciągnij myszą po kolumnie dnia, żeby zaznaczyć przedział, potem wybierz status.
export function WeekCalendar({ schoolId, facilities }: { schoolId: string; facilities: Facility[] }) {
  const [facilityId, setFacilityId] = useState(facilities[0]?.id ?? '');
  const [weekStart, setWeekStart] = useState(startOfWeek(todayInWarsaw()));
  const [edits, setEdits] = useState<Record<string, Cell[]>>({});
  const [drag, setDrag] = useState<Selection | null>(null);
  const [move, setMove] = useState<Move | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showImport, setShowImport] = useState(false);

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = todayInWarsaw();
  const dirtyDates = Object.keys(edits).sort();

  const load = useLoad(async () => {
    if (!facilityId) return null;
    const from = toWarsawIso(weekStart, '00:00');
    const to = toWarsawIso(addDays(weekStart, 7), '00:00');
    const [availability, reservations] = await Promise.all([
      api.getAvailability(facilityId, from, to),
      api.listSchoolReservations(schoolId, { facilityId, from, to }),
    ]);
    return { slots: availability.slots, reservations: reservations.filter((r) => r.status === 'CONFIRMED') };
  }, [facilityId, weekStart, schoolId]);

  useEffect(() => {
    setEdits({});
    setSelection(null);
  }, [load.data]);

  // Koniec przeciągania także poza siatką.
  useEffect(() => {
    if (!drag) return;
    const finish = () => {
      setSelection({ date: drag.date, from: Math.min(drag.from, drag.to), to: Math.max(drag.from, drag.to) });
      setDrag(null);
    };
    window.addEventListener('mouseup', finish);
    return () => window.removeEventListener('mouseup', finish);
  }, [drag]);

  // Upuszczenie przesuwanego bloku także poza siatką.
  useEffect(() => {
    if (!move) return;
    const finish = () => {
      finishMove(move);
      setMove(null);
    };
    window.addEventListener('mouseup', finish);
    return () => window.removeEventListener('mouseup', finish);
  });

  const reservations = load.data?.reservations ?? [];
  const cellsFor = (date: string) => edits[date] ?? slotsToCells(load.data?.slots ?? [], date, TIMES);
  const reservedIn = (date: string, from: number, length: number) =>
    TIMES.slice(from, from + length).some((t) => isCellReserved(reservations, date, t));

  function startMove(date: string, index: number) {
    const block = blockAt(cellsFor(date), index);
    if (!block) return;
    setInfo(null);
    setError(null);
    setSelection(null);
    setMove({ date, start: block.start, length: block.end - block.start + 1, to: block.start });
  }

  function hoverMove(index: number) {
    if (!move) return;
    // Blok „trzymamy” za pierwszy wiersz; nie wychodzi poza godziny kalendarza.
    const to = Math.max(0, Math.min(index, TIMES.length - move.length));
    if (to !== move.to) setMove({ ...move, to });
  }

  function finishMove({ date, start, length, to }: Move) {
    if (to === start) return;
    const cells = cellsFor(date);
    const status = cells[start].status;
    // Dostępny blok z rezerwacją w środku nie może zniknąć spod rezerwacji;
    // blokada (lub puste) nie może przykryć rezerwacji.
    if (status === 'AVAILABLE' && reservedIn(date, start, length)) {
      return setError('Tego bloku nie można przesunąć — jest w nim potwierdzona rezerwacja.');
    }
    if (status !== 'AVAILABLE' && reservedIn(date, to, length)) {
      return setError('Blokada nie może przykryć potwierdzonej rezerwacji.');
    }
    const moved = moveBlock(cells, start, length, to);
    setEdits({ ...edits, [date]: moved });
    setInfo(`Przesunięto blok na ${blockLabel(moved, to, length)} — pamiętaj o „Zapisz zmiany”.`);
  }

  // Podczas przesuwania pokazujemy dzień tak, jak będzie wyglądał po upuszczeniu.
  const displayedCells = (date: string) =>
    move && move.date === date ? moveBlock(cellsFor(date), move.start, move.length, move.to) : cellsFor(date);

  function confirmLeave(): boolean {
    return dirtyDates.length === 0 || confirm('Masz niezapisane zmiany. Porzucić je?');
  }

  function goToWeek(date: string) {
    if (confirmLeave()) setWeekStart(startOfWeek(date));
  }

  function changeFacility(id: string) {
    if (confirmLeave()) setFacilityId(id);
  }

  function applyStatus(status: AvailabilityStatus | null) {
    if (!selection) return;
    const { date, from, to } = selection;
    const start = TIMES[from];
    const end = fromMinutes(toMinutes(TIMES[to]) + SLOT_MINUTES);
    if (status !== 'AVAILABLE' && TIMES.slice(from, to + 1).some((t) => isCellReserved(reservations, date, t))) {
      setError('Zaznaczenie obejmuje potwierdzoną rezerwację. Najpierw ją anuluj w zakładce „Rezerwacje”.');
      return;
    }
    setError(null);
    setInfo(null);
    setEdits({ ...edits, [date]: markRange(cellsFor(date), start, end, status, note.trim()) });
    setSelection(null);
  }

  async function handleSave() {
    for (const date of dirtyDates) {
      const validationError = validateRuns(cellsToRuns(edits[date]));
      if (validationError) return setError(`${formatDate(date)}: ${validationError}`);
    }
    setError(null);
    setSaving(true);
    try {
      await saveDays(schoolId, facilityId, dirtyDates.map((date) => ({ date, cells: edits[date] })));
      setInfo(`Zapisano zmiany (${plural(dirtyDates.length, 'dzień', 'dni', 'dni')}).`);
      await load.reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (facilities.length === 0) return <p className="muted">Placówka nie ma aktywnych obiektów. Obiekty dodaje MOSiR.</p>;

  const active = drag ?? selection;
  const isSelected = (date: string, i: number) =>
    active !== null && active.date === date && i >= Math.min(active.from, active.to) && i <= Math.max(active.from, active.to);
  const selectionLabel =
    selection &&
    `${WEEKDAY_SHORT[days.indexOf(selection.date) + 1]} ${formatDate(selection.date)}, ${TIMES[selection.from]}–${fromMinutes(toMinutes(TIMES[selection.to]) + SLOT_MINUTES)}`;

  return (
    <section className="week-calendar">
      <div className="cal-header">
        <button type="button" className="btn-secondary" onClick={() => goToWeek(today)}>Dziś</button>
        <button type="button" className="btn-icon" onClick={() => goToWeek(addDays(weekStart, -7))} aria-label="Poprzedni tydzień">‹</button>
        <button type="button" className="btn-icon" onClick={() => goToWeek(addDays(weekStart, 7))} aria-label="Następny tydzień">›</button>
        <h2 className="cal-range">{formatDate(days[0])} – {formatDate(days[6])}</h2>
        <span className="spacer" />
        <select value={facilityId} onChange={(e) => changeFacility(e.target.value)} aria-label="Obiekt">
          {facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
        </select>
        <button type="button" className="btn-secondary" onClick={() => setShowImport(!showImport)}>
          Plan lekcji
        </button>
      </div>

      {showImport && (
        <LessonPlanEditor
          schoolId={schoolId}
          facilities={facilities}
          defaultFacilityId={facilityId}
          onClose={() => setShowImport(false)}
          onApplied={(message) => {
            setShowImport(false);
            setInfo(message);
            void load.reload();
          }}
        />
      )}

      <div className="toolbar">
        <span className="selection-label">
          {selectionLabel ? (
            <>Zaznaczono: <strong>{selectionLabel}</strong></>
          ) : (
            'Przeciągnij po dniu, aby zaznaczyć godziny. Złap blok za ⠿, aby go przesunąć.'
          )}
        </span>
        <button type="button" className="btn-ok" disabled={!selection} onClick={() => applyStatus('AVAILABLE')}>Dostępny</button>
        <input className="note-input" placeholder="Notatka do blokady" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="button" className="btn-danger" disabled={!selection} onClick={() => applyStatus('UNAVAILABLE')}>Niedostępny</button>
        <button type="button" className="btn-secondary" disabled={!selection} onClick={() => applyStatus(null)}>Wyczyść</button>
      </div>

      <ErrorBox message={load.error ?? error} />
      {info && <p className="success">{info}</p>}

      <div className={move ? 'cal-grid-wrap is-moving' : 'cal-grid-wrap'}>
        <div className="cal-days-header">
          <span />
          {days.map((date, i) => (
            <span key={date} className={date === today ? 'cal-day-name cal-today' : 'cal-day-name'}>
              <small>{WEEKDAY_SHORT[i + 1]}</small>
              <strong>{Number(date.slice(8))}</strong>
              {edits[date] && <em title="Niezapisane zmiany"> •</em>}
            </span>
          ))}
        </div>
        {/* Bez własnego paska przewijania — kółko myszy zawsze przewija stronę. */}
        <div>
          {load.loading ? (
            <p className="muted cal-loading">Ładowanie…</p>
          ) : (
            <div className="cal-body">
              <div className="cal-hours">
                {TIMES.map((t) => (
                  <span key={t} className="cal-hour">{t.endsWith(':00') ? t : ''}</span>
                ))}
              </div>
              {days.map((date) => (
                <DayColumn
                  key={date}
                  date={date}
                  cells={displayedCells(date)}
                  reservations={reservations}
                  isSelected={(i) => isSelected(date, i)}
                  isMoving={(i) => move?.date === date && i >= move.to && i < move.to + move.length}
                  onCellDown={(i) => {
                    setInfo(null);
                    setSelection(null);
                    setDrag({ date, from: i, to: i });
                  }}
                  onCellEnter={(i) => {
                    if (move?.date === date) hoverMove(i);
                    else if (drag?.date === date) setDrag({ ...drag, to: i });
                  }}
                  onGripDown={(i) => startMove(date, i)}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="legend">
        <span><i className="cell-available" /> Dostępny</span>
        <span><i className="cell-unavailable" /> Niedostępny</span>
        <span><i className="cell-unset" /> Nieustawione (zamknięte)</span>
        <span><i className="legend-reservation" /> Rezerwacja</span>
      </div>

      <div className="actions sticky-actions">
        <button type="button" onClick={handleSave} disabled={dirtyDates.length === 0 || saving}>
          {saving ? 'Zapisywanie…' : 'Zapisz zmiany'}
        </button>
        <button type="button" className="btn-secondary" disabled={dirtyDates.length === 0} onClick={() => setEdits({})}>
          Odrzuć zmiany
        </button>
        {dirtyDates.length > 0 && <span className="muted">Niezapisane dni: {dirtyDates.map(formatDate).join(', ')}</span>}
      </div>
    </section>
  );
}

function DayColumn({
  date,
  cells,
  reservations,
  isSelected,
  isMoving,
  onCellDown,
  onCellEnter,
  onGripDown,
}: {
  date: string;
  cells: Cell[];
  reservations: Reservation[];
  isSelected: (index: number) => boolean;
  isMoving: (index: number) => boolean;
  onCellDown: (index: number) => void;
  onCellEnter: (index: number) => void;
  onGripDown: (index: number) => void;
}) {
  const viewStart = toMinutes(CALENDAR_START);
  const viewEnd = toMinutes(CALENDAR_END);
  const dayReservations = reservations.filter((r) => warsawParts(r.startsAt).date === date);

  // Pierwsza komórka ciągłego bloku dostaje uchwyt, godziny i notatkę.
  const isBlockStart = (i: number) =>
    cells[i].status !== null && (i === 0 || cells[i - 1].note !== cells[i].note || cells[i - 1].status !== cells[i].status);
  const blockLength = (i: number) => {
    const block = blockAt(cells, i);
    return block ? block.end - block.start + 1 : 1;
  };

  return (
    <div className="cal-day">
      {cells.map((cell, i) => {
        const status = cell.status === 'AVAILABLE' ? 'cell-available' : cell.status === 'UNAVAILABLE' ? 'cell-unavailable' : 'cell-unset';
        return (
          <div
            key={cell.time}
            className={`cal-slot ${status}${isSelected(i) ? ' cell-selected' : ''}${isMoving(i) ? ' cell-moving' : ''}${cell.time.endsWith(':00') ? ' slot-hour' : ''}`}
            onMouseDown={(e) => {
              e.preventDefault();
              onCellDown(i);
            }}
            onMouseEnter={() => onCellEnter(i)}
            title={`${cell.time} ${cell.note}`}
          >
            {isBlockStart(i) && (
              <>
                <span
                  className="block-grip"
                  title="Przeciągnij, aby przesunąć blok wyżej lub niżej"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onGripDown(i);
                  }}
                >
                  ⠿
                </span>
                <span className="block-time">{blockLabel(cells, i, blockLength(i))}</span>
                {cell.note && <span className="slot-note"> {cell.note}</span>}
              </>
            )}
          </div>
        );
      })}
      {dayReservations.map((r) => {
        const start = Math.max(toMinutes(warsawParts(r.startsAt).time), viewStart);
        const endParts = warsawParts(r.endsAt);
        const end = Math.min(endParts.date === date ? toMinutes(endParts.time) : viewEnd, viewEnd);
        if (end <= start) return null;
        return (
          <div
            key={r.id}
            className="cal-event"
            style={{
              top: ((start - viewStart) / SLOT_MINUTES) * ROW_HEIGHT,
              height: ((end - start) / SLOT_MINUTES) * ROW_HEIGHT - 2,
            }}
            title="Rezerwacja"
          >
            <strong>{fromMinutes(start)}–{fromMinutes(end)}</strong>
            <span>{r.companyName ?? r.ownerName ?? 'Rezerwacja'}</span>
            {r.type === 'GROUP' && <span>{r.participantsCount} os.</span>}
          </div>
        );
      })}
    </div>
  );
}
