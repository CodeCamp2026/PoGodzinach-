import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { formatDate, fromMinutes, MIN_RESERVATION_MINUTES, SLOT_MINUTES, toMinutes, WEEKDAY_SHORT } from '../../lib/time';
import type { AvailabilityStatus } from '../../types';
import { TIMES } from './calendarData';

// Okienko edycji przedziału w kalendarzu dostępności: otwiera się od razu po zaznaczeniu
// godzin albo kliknięciu w istniejący blok.

export interface EditorState {
  date: string;
  from: number; // indeks komórki (włącznie)
  to: number; // indeks komórki (włącznie)
  status: AvailabilityStatus;
  note: string;
  /** Edytowany istniejący blok — przy zmianie godzin jego stare miejsce zostaje wyczyszczone. */
  original: { from: number; to: number } | null;
  /** Inne dni tygodnia, na które kopiujemy ten sam przedział. */
  copyTo: string[];
}

export interface EditorPosition {
  top: number;
  left: number;
}

export const EDITOR_WIDTH = 330;

export const endTime = (index: number) => fromMinutes(toMinutes(TIMES[index]) + SLOT_MINUTES);

function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}

const STATUS_OPTIONS: { status: AvailabilityStatus; label: string; hint: string; className: string }[] = [
  { status: 'AVAILABLE', label: 'Dostępny', hint: 'można rezerwować', className: 'cell-available' },
  { status: 'UNAVAILABLE', label: 'Niedostępny', hint: 'blokada', className: 'cell-unavailable' },
];

export function SlotEditor({
  editor,
  days,
  position,
  conflicts,
  onChange,
  onApply,
  onClear,
  onCancel,
}: {
  editor: EditorState;
  days: string[];
  position: EditorPosition;
  /** Daty, na których wybrany status przykryłby potwierdzoną rezerwację. */
  conflicts: { apply: string[]; clear: string[] };
  onChange: (next: EditorState) => void;
  onApply: () => void;
  onClear: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const minutes = (editor.to - editor.from + 1) * SLOT_MINUTES;
  const tooShort = editor.status === 'AVAILABLE' && minutes < MIN_RESERVATION_MINUTES;
  const dayLabel = (date: string) => `${WEEKDAY_SHORT[days.indexOf(date) + 1]} ${formatDate(date)}`;

  // Okienko nie może wyjść poza dół ekranu — wtedy podnosimy je o brakującą wysokość.
  const [shift, setShift] = useState(0);
  useLayoutEffect(() => {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    // rect jest już przesunięty o `shift` — liczymy od położenia bazowego.
    const overflow = rect.bottom + shift - (window.innerHeight - 8);
    setShift(Math.max(0, Math.min(overflow, rect.top + shift - 8)));
  }, [position.top, editor.status, conflicts.apply.length, tooShort]);

  // Fokus na pierwszym polu i zamykanie kliknięciem poza okienkiem.
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('select, button')?.focus();
  }, []);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onCancel();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [onCancel]);

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Escape') onCancel();
    if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement) && conflicts.apply.length === 0) {
      e.preventDefault();
      onApply();
    }
  }

  const setFrom = (from: number) => onChange({ ...editor, from, to: Math.max(editor.to, from) });
  const toggleCopy = (date: string) =>
    onChange({ ...editor, copyTo: editor.copyTo.includes(date) ? editor.copyTo.filter((d) => d !== date) : [...editor.copyTo, date] });

  return createPortal(
    <div
      ref={ref}
      className="slot-editor"
      role="dialog"
      aria-label="Edycja przedziału"
      style={{ top: position.top - shift, left: position.left, width: EDITOR_WIDTH } as CSSProperties}
      onKeyDown={onKeyDown}
    >
      <div className="slot-editor-head">
        <div>
          <span className="slot-editor-kicker">{editor.original ? 'Edycja bloku' : 'Nowy przedział'}</span>
          <strong>{dayLabel(editor.date)}</strong>
        </div>
        <button type="button" className="slot-editor-close" aria-label="Zamknij" onClick={onCancel}>×</button>
      </div>

      <div className="slot-editor-times">
        <label>
          Od
          <select value={editor.from} onChange={(e) => setFrom(Number(e.target.value))}>
            {TIMES.map((t, i) => <option key={t} value={i}>{t}</option>)}
          </select>
        </label>
        <span className="slot-editor-dash">–</span>
        <label>
          Do
          <select value={editor.to} onChange={(e) => onChange({ ...editor, to: Number(e.target.value) })}>
            {TIMES.map((t, i) => i >= editor.from && <option key={t} value={i}>{endTime(i)}</option>)}
          </select>
        </label>
        <span className="slot-editor-duration">{formatDuration(minutes)}</span>
      </div>

      <div className="slot-editor-status" role="radiogroup" aria-label="Status">
        {STATUS_OPTIONS.map((o) => (
          <button
            key={o.status}
            type="button"
            role="radio"
            aria-checked={editor.status === o.status}
            className={editor.status === o.status ? 'status-option is-active' : 'status-option'}
            onClick={() => onChange({ ...editor, status: o.status })}
          >
            <i className={o.className} aria-hidden="true" />
            <span>
              <strong>{o.label}</strong>
              <small>{o.hint}</small>
            </span>
          </button>
        ))}
      </div>

      {editor.status === 'UNAVAILABLE' && (
        <label>
          Notatka (widoczna w kalendarzu)
          <input
            value={editor.note}
            maxLength={80}
            placeholder="np. Lekcje WF, zawody, remont"
            onChange={(e) => onChange({ ...editor, note: e.target.value })}
          />
        </label>
      )}

      <div className="slot-editor-copy">
        <span className="dash-label">Zastosuj też w te dni</span>
        <div className="day-chips">
          {days.map((date) =>
            date === editor.date ? null : (
              <button
                key={date}
                type="button"
                className={editor.copyTo.includes(date) ? 'day-chip is-active' : 'day-chip'}
                aria-pressed={editor.copyTo.includes(date)}
                onClick={() => toggleCopy(date)}
                title={formatDate(date)}
              >
                {WEEKDAY_SHORT[days.indexOf(date) + 1]}
              </button>
            ),
          )}
        </div>
      </div>

      {tooShort && (
        <p className="slot-editor-warn">Dostępny przedział krótszy niż 60 minut nie pozwoli na żadną rezerwację — zapis go odrzuci, chyba że połączy się z sąsiednim.</p>
      )}
      {conflicts.apply.length > 0 && (
        <p className="slot-editor-error">
          Przykryłoby to potwierdzoną rezerwację ({conflicts.apply.map(dayLabel).join(', ')}). Najpierw anuluj ją w zakładce „Rezerwacje”.
        </p>
      )}

      <div className="slot-editor-actions">
        <button type="button" onClick={onApply} disabled={conflicts.apply.length > 0}>
          Zastosuj
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>Anuluj</button>
        <span className="spacer" />
        <button
          type="button"
          className="btn-danger"
          onClick={onClear}
          disabled={conflicts.clear.length > 0}
          title={conflicts.clear.length > 0 ? 'W przedziale jest potwierdzona rezerwacja' : 'Ustaw jako nieustawione (zamknięte)'}
        >
          Wyczyść
        </button>
      </div>
      <p className="slot-editor-foot muted">Enter — zastosuj · Esc — anuluj · zmiany trafią do bazy po „Zapisz zmiany”.</p>
    </div>,
    document.body,
  );
}
