import { useState } from 'react';
import { errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { addDays, formatDateTime, todayInWarsaw, toWarsawIso, warsawParts } from '../../lib/time';
import { useLoad } from '../../lib/useLoad';
import type { Facility, Reservation, ReservationStatus, ReservationType } from '../../types';

const TYPE_LABELS: Record<ReservationType, string> = {
  INDIVIDUAL: 'Indywidualna',
  GROUP: 'Grupowa',
  COMPANY: 'Firmowa',
};

const STATUS_LABELS: Record<ReservationStatus, string> = {
  CONFIRMED: 'Potwierdzona',
  CANCELLED: 'Anulowana',
  EXPIRED: 'Wygasła',
};

const formatPrice = (price: string) => `${Number(price).toFixed(2).replace('.', ',')} zł`;

// W-006: dyrektor przegląda rezerwacje obiektów swojej szkoły i może je anulować.
export function ReservationsSection({ schoolId, facilities }: { schoolId: string; facilities: Facility[] }) {
  const [facilityId, setFacilityId] = useState('');
  const [from, setFrom] = useState(todayInWarsaw());
  const [to, setTo] = useState(addDays(todayInWarsaw(), 14));
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useLoad(
    () =>
      api.listSchoolReservations(schoolId, {
        facilityId: facilityId || undefined,
        from: toWarsawIso(from, '00:00'),
        to: toWarsawIso(addDays(to, 1), '00:00'),
      }),
    [schoolId, facilityId, from, to],
  );

  async function handleCancel(r: Reservation) {
    const who = r.companyName ?? r.ownerName ?? '—';
    if (!confirm(`Anulować rezerwację: ${r.facilityName}, ${formatDateTime(r.startsAt)}, ${who}? Kod wejścia przestanie działać.`)) return;
    setActionError(null);
    try {
      await api.cancelReservation(r.id);
      void load.reload();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  return (
    <section>
      <div className="section-header">
        <h2>Rezerwacje</h2>
        <label className="inline">
          Obiekt
          <select value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
            <option value="">Wszystkie</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </label>
        <label className="inline">
          Od
          <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        </label>
        <label className="inline">
          Do
          <input type="date" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
        </label>
      </div>

      <ErrorBox message={load.error ?? actionError} />
      {load.loading && <p className="muted">Ładowanie…</p>}
      {load.data && (
        <table>
          <thead>
            <tr>
              <th>Termin</th>
              <th>Obiekt</th>
              <th>Typ</th>
              <th>Kto</th>
              <th>Osób</th>
              <th>Cena</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {load.data.length === 0 && (
              <tr>
                <td colSpan={8} className="muted">Brak rezerwacji w wybranym okresie.</td>
              </tr>
            )}
            {load.data.map((r) => (
              <tr key={r.id} className={r.status === 'CONFIRMED' ? '' : 'row-inactive'}>
                <td>
                  {formatDateTime(r.startsAt)}–{warsawParts(r.endsAt).time}
                </td>
                <td>{r.facilityName}</td>
                <td>{TYPE_LABELS[r.type]}</td>
                <td>{r.companyName ?? r.ownerName ?? '—'}</td>
                <td>{r.participantsCount}</td>
                <td>{formatPrice(r.price)}</td>
                <td>{STATUS_LABELS[r.status]}</td>
                <td className="actions">
                  {r.status === 'CONFIRMED' && (
                    <button type="button" className="btn-danger" onClick={() => handleCancel(r)}>
                      Anuluj
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
