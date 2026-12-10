import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
import { EDITOR_WIDTH, endTime, SlotEditor, type EditorPosition, type EditorState } from './SlotEditor';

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
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [editorPos, setEditorPos] = useState<EditorPosition | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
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
    setEditor(null);
  }, [load.data]);

  // Koniec przeciągania (także poza siatką) od razu otwiera okienko edycji.
  useEffect(() => {
    if (!drag) return;
    const finish = () => {
      openEditor(drag.date, Math.min(drag.from, drag.to), Math.max(drag.from, drag.to), drag.from === drag.to);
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
    setEditor(null);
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

  // Kliknięcie w blok edytuje cały blok; kliknięcie w puste pole proponuje 60 minut;
  // zaznaczenie przeciągnięciem edytuje dokładnie zaznaczone godziny.
  function openEditor(date: string, from: number, to: number, isClick: boolean) {
    setInfo(null);
    setError(null);
    const cells = cellsFor(date);
    const block = isClick ? blockAt(cells, from) : null;
    if (block) {
      const first = cells[block.start];
      setEditor({ date, from: block.start, to: block.end, status: first.status!, note: first.note, original: { from: block.start, to: block.end }, copyTo: [] });
      return;
    }
    const first = cells[from];
    setEditor({
      date, from, to: isClick ? Math.min(from + 1, TIMES.length - 1) : to,
      status: first.status ?? 'AVAILABLE', note: first.note, original: null, copyTo: [],
    });
  }

  // Dni po zastosowaniu okienka; `status` null = wyczyszczenie przedziału.
  function editedDays(ed: EditorState, status: AvailabilityStatus | null) {
    const result: Record<string, Cell[]> = {};
    const conflicts: string[] = [];
    for (const date of [ed.date, ...ed.copyTo]) {
      const before = cellsFor(date);
      let cells = before;
      if (date === ed.date && ed.original) cells = markRange(cells, TIMES[ed.original.from], endTime(ed.original.to), null);
      cells = markRange(cells, TIMES[ed.from], endTime(ed.to), status, ed.note.trim());
      // Potwierdzona rezerwacja musi zostać w godzinach „Dostępny”.
      const lost = cells.some(
        (c, i) => c.status !== before[i].status && c.status !== 'AVAILABLE' && isCellReserved(reservations, date, c.time),
      );
      if (lost) conflicts.push(date);
      result[date] = cells;
    }
    return { result, conflicts };
  }

  function applyEditor(status: AvailabilityStatus | null) {
    if (!editor) return;
    const { result, conflicts } = editedDays(editor, status);
    if (conflicts.length > 0) return;
    setEdits({ ...edits, ...result });
    const count = 1 + editor.copyTo.length;
    const what = status === null ? 'Wyczyszczono' : status === 'AVAILABLE' ? 'Ustawiono „Dostępny”' : 'Ustawiono „Niedostępny”';
    setInfo(`${what} ${TIMES[editor.from]}–${endTime(editor.to)}${count > 1 ? ` w ${count} dniach` : ''} — pamiętaj o „Zapisz zmiany”.`);
    setEditor(null);
  }

  const closeEditor = useCallback(() => setEditor(null), []);

  // Okienko obok zaznaczenia: po prawej stronie kolumny, a gdy brak miejsca — po lewej.
  useLayoutEffect(() => {
    if (!editor || !gridRef.current) return setEditorPos(null);
    const column = gridRef.current.querySelector<HTMLElement>(`[data-date="${editor.date}"]`);
    if (!column) return;
    const rect = column.getBoundingClientRect();
    const gap = 10;
    const fitsRight = rect.right + gap + EDITOR_WIDTH <= window.innerWidth - 8;
    const left = fitsRight ? rect.right + gap : Math.max(8, rect.left - gap - EDITOR_WIDTH);
    const top = Math.max(rect.top + editor.from * ROW_HEIGHT, 8) + window.scrollY;
    setEditorPos({ top, left: left + window.scrollX });
  }, [editor?.date, editor?.from]);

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

  const isDragged = (date: string, i: number) =>
    drag !== null && drag.date === date && i >= Math.min(drag.from, drag.to) && i <= Math.max(drag.from, drag.to);
  const isEdited = (date: string, i: number) =>
    editor !== null && (editor.date === date || editor.copyTo.includes(date)) && i >= editor.from && i <= editor.to;
  // Podgląd na żywo: kalendarz pokazuje dzień tak, jak będzie wyglądał po „Zastosuj”.
  const preview = editor ? editedDays(editor, editor.status) : null;
  const editorConflicts = editor ? { apply: preview!.conflicts, clear: editedDays(editor, null).conflicts } : { apply: [], clear: [] };
  const shownCells = (date: string) => preview?.result[date] ?? displayedCells(date);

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

      <p className="muted small cal-hint">
        Kliknij blok, aby go edytować, albo przeciągnij po dniu, aby zaznaczyć nowe godziny — okienko edycji otworzy się od razu.
        Złap blok za ⠿, aby go przesunąć.
      </p>

      <ErrorBox message={load.error ?? error} />
      {info && <p className="success">{info}</p>}

      <div ref={gridRef} className={move ? 'cal-grid-wrap is-moving' : 'cal-grid-wrap'}>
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
                  cells={shownCells(date)}
                  reservations={reservations}
                  isSelected={(i) => isDragged(date, i)}
                  isEdited={(i) => isEdited(date, i)}
                  isMoving={(i) => move?.date === date && i >= move.to && i < move.to + move.length}
                  onCellDown={(i) => {
                    setInfo(null);
                    setEditor(null);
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

      {editor && editorPos && (
        <SlotEditor
          editor={editor}
          days={days}
          position={editorPos}
          conflicts={editorConflicts}
          onChange={setEditor}
          onApply={() => applyEditor(editor.status)}
          onClear={() => applyEditor(null)}
          onCancel={closeEditor}
        />
      )}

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
  isEdited,
  isMoving,
  onCellDown,
  onCellEnter,
  onGripDown,
}: {
  date: string;
  cells: Cell[];
  reservations: Reservation[];
  isSelected: (index: number) => boolean;
  isEdited: (index: number) => boolean;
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
    <div className="cal-day" data-date={date}>
      {cells.map((cell, i) => {
        const status = cell.status === 'AVAILABLE' ? 'cell-available' : cell.status === 'UNAVAILABLE' ? 'cell-unavailable' : 'cell-unset';
        return (
          <div
            key={cell.time}
            className={`cal-slot ${status}${isSelected(i) ? ' cell-selected' : ''}${isEdited(i) ? ' cell-editing' : ''}${isEdited(i) && !isEdited(i - 1) ? ' edit-first' : ''}${isEdited(i) && !isEdited(i + 1) ? ' edit-last' : ''}${isMoving(i) ? ' cell-moving' : ''}${cell.time.endsWith(':00') ? ' slot-hour' : ''}`}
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
