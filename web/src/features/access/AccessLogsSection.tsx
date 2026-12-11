import { useState } from 'react';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { formatDateTime } from '../../lib/time';
import { useLoad } from '../../lib/useLoad';
import type { AccessDirection, AccessEvent, AccessMethod, AccessResult, Facility } from '../../types';

const DIRECTION_LABELS: Record<AccessDirection, string> = {
  ENTRY: 'Wejście',
  EXIT: 'Wyjście',
};

const METHOD_LABELS: Record<AccessMethod, string> = {
  QR: 'Kod QR',
  NFC: 'NFC',
};

const RESULT_LABELS: Record<AccessResult, string> = {
  GRANTED: 'Dostęp przyznany',
  DENIED: 'Odmowa',
};

// Backend przyjmuje limit 1–200; pokazujemy kilka typowych wartości.
const LIMITS = [50, 100, 200];

function userName(event: AccessEvent) {
  const name = [event.userFirstName, event.userLastName].filter(Boolean).join(' ');
  return name || event.userEmail || '—';
}

// Logi wejść/wyjść wybranego obiektu (ARCHITECTURE.md §8.4). Endpoint jest tylko do odczytu,
// a backend i tak ogranicza dostęp do MOSiR i dyrektora właściwej szkoły.
export function AccessLogsSection({
  facilities,
  heading = true,
}: {
  facilities: Facility[];
  heading?: boolean;
}) {
  const [facilityId, setFacilityId] = useState(() => facilities[0]?.id ?? '');
  const [limit, setLimit] = useState(LIMITS[0]);

  // Gdy lista obiektów dojdzie po pierwszym renderze (np. panel MOSiR), wybierz pierwszy z nich.
  const selectedFacilityId = facilityId || facilities[0]?.id || '';
  const load = useLoad(
    () => (selectedFacilityId ? api.listFacilityAccessEvents(selectedFacilityId, limit) : Promise.resolve([])),
    [selectedFacilityId, limit],
  );

  return (
    <section>
      <div className="section-header">
        {heading && <h2>Logi wejść i wyjść</h2>}
        <label className="inline">
          Obiekt
          <select value={selectedFacilityId} onChange={(e) => setFacilityId(e.target.value)}>
            {facilities.length === 0 && <option value="">Brak aktywnych obiektów</option>}
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </label>
        <label className="inline">
          Pokaż
          <select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
            {LIMITS.map((l) => (
              <option key={l} value={l}>{l} ostatnich</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => void load.reload()}
          disabled={!selectedFacilityId || load.loading}
        >
          Odśwież
        </button>
      </div>

      <ErrorBox message={load.error} />
      {load.loading && <p className="muted">Ładowanie…</p>}
      {!load.loading && facilities.length === 0 && (
        <p className="muted">Brak aktywnych obiektów — dodaj obiekt, aby zbierać logi wejść.</p>
      )}
      {!load.loading && load.data && facilities.length > 0 && (
        <>
          <table>
            <thead>
              <tr>
                <th>Termin</th>
                <th>Obiekt</th>
                <th>Użytkownik</th>
                <th>Kierunek</th>
                <th>Metoda</th>
                <th>Wynik</th>
                <th>Powód</th>
              </tr>
            </thead>
            <tbody>
              {load.data.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted">Brak zdarzeń wejść/wyjść dla tego obiektu.</td>
                </tr>
              )}
              {load.data.map((event) => (
                <tr key={event.id} className={event.result === 'DENIED' ? 'row-inactive' : ''}>
                  <td>{formatDateTime(event.createdAt)}</td>
                  <td>{event.facilityName}</td>
                  <td>
                    {userName(event)}
                    {event.userEmail && event.userEmail !== userName(event) && (
                      <small className="muted"> {event.userEmail}</small>
                    )}
                  </td>
                  <td>{DIRECTION_LABELS[event.direction]}</td>
                  <td>{METHOD_LABELS[event.method]}</td>
                  <td>
                    <span className={event.result === 'GRANTED' ? 'badge badge-ok' : 'badge badge-warn'}>
                      {RESULT_LABELS[event.result]}
                    </span>
                  </td>
                  <td>{event.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted small">
            Zdarzenia zapisuje backend po weryfikacji kodu QR/NFC. Lista jest tylko do odczytu.
          </p>
        </>
      )}
    </section>
  );
}
