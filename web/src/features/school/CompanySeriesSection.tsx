import { useState, type FormEvent } from 'react';
import { ApiError, errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { addDays, formatDate, gridTimes, todayInWarsaw, validateTimeRange, WEEKDAY_NAMES } from '../../lib/time';
import { useLoad } from '../../lib/useLoad';
import type { CompanySeries, Facility } from '../../types';

// Godziny w formularzu: pełna siatka 30-minutowa (seria firmowa może wychodzić poza kalendarz).
const TIME_OPTIONS = gridTimes('06:00', '23:30');
const END_TIME_OPTIONS = gridTimes('06:30', '24:00');

const emptyForm = () => ({
  companyName: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  weekday: '2',
  startsAtLocal: '18:00',
  endsAtLocal: '20:00',
  validFrom: todayInWarsaw(),
  validUntil: addDays(todayInWarsaw(), 90),
  participantsCount: '',
});

// W-008: dyrektor wprowadza stałe, cotygodniowe terminy uzgodnione z firmą.
export function CompanySeriesSection({ facilities }: { facilities: Facility[] }) {
  const load = useLoad(api.listCompanySeries, []);
  // MOSiR dostaje serie wszystkich placówek — pokazujemy tylko te z obiektów bieżącej szkoły.
  const seriesList = load.data?.filter((s) => facilities.some((f) => f.id === s.facilityId));
  const [form, setForm] = useState(emptyForm);
  const [facilityId, setFacilityId] = useState(facilities[0]?.id ?? '');
  const [error, setError] = useState<string | null>(null);
  const [conflicts, setConflicts] = useState<{ startsAt: string; endsAt: string; reason: string }[]>([]);
  const [info, setInfo] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const set = (key: keyof ReturnType<typeof emptyForm>) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value });

  function validate(): string | null {
    if (!form.companyName.trim()) return 'Podaj nazwę firmy.';
    if (!facilityId) return 'Wybierz obiekt.';
    const timeError = validateTimeRange(form.startsAtLocal, form.endsAtLocal);
    if (timeError) return timeError;
    if (form.validUntil < form.validFrom) return 'Data końcowa nie może być wcześniejsza niż początkowa.';
    const count = form.participantsCount.trim();
    if (count && (!Number.isInteger(Number(count)) || Number(count) < 1)) return 'Liczba uczestników musi być dodatnią liczbą całkowitą.';
    return null;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setInfo(null);
    setConflicts([]);
    const validationError = validate();
    if (validationError) return setError(validationError);
    setError(null);
    setSaving(true);
    try {
      const created = await api.createCompanySeries({
        company: {
          name: form.companyName.trim(),
          ...(form.contactName.trim() && { contactName: form.contactName.trim() }),
          ...(form.contactEmail.trim() && { contactEmail: form.contactEmail.trim() }),
          ...(form.contactPhone.trim() && { contactPhone: form.contactPhone.trim() }),
        },
        facilityId,
        weekday: Number(form.weekday),
        startsAtLocal: form.startsAtLocal,
        endsAtLocal: form.endsAtLocal,
        validFrom: form.validFrom,
        validUntil: form.validUntil,
        participantsCount: form.participantsCount.trim() ? Number(form.participantsCount) : null,
      });
      setInfo(`Zapisano serię dla firmy ${created.companyName ?? form.companyName.trim()}. Terminy pojawiły się w rezerwacjach.`);
      setForm(emptyForm());
      void load.reload();
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiError && Array.isArray(err.details?.conflicts)) {
        setConflicts(err.details.conflicts as { startsAt: string; endsAt: string; reason: string }[]);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCancel(s: CompanySeries) {
    if (!confirm(`Anulować serię firmy ${s.companyName ?? '—'}? Przyszłe terminy zostaną anulowane.`)) return;
    setError(null);
    setInfo(null);
    try {
      await api.cancelCompanySeries(s.id);
      void load.reload();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  if (facilities.length === 0) return <p className="muted">Placówka nie ma aktywnych obiektów.</p>;

  return (
    <section>
      <h2>Rezerwacje cykliczne dla firm</h2>
      <p className="muted">Wprowadź terminy uzgodnione wcześniej z firmą. System sprawdzi kolizje dla każdego tygodnia.</p>

      <form className="card form-grid" onSubmit={handleSubmit}>
        <h3>Nowa seria</h3>
        <label>
          Nazwa firmy *
          <input value={form.companyName} onChange={set('companyName')} required />
        </label>
        <label>
          Osoba kontaktowa
          <input value={form.contactName} onChange={set('contactName')} />
        </label>
        <label>
          Email kontaktowy
          <input type="email" value={form.contactEmail} onChange={set('contactEmail')} />
        </label>
        <label>
          Telefon kontaktowy
          <input type="tel" value={form.contactPhone} onChange={set('contactPhone')} />
        </label>
        <label>
          Obiekt *
          <select value={facilityId} onChange={(e) => setFacilityId(e.target.value)}>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>{f.name}</option>
            ))}
          </select>
        </label>
        <label>
          Dzień tygodnia *
          <select value={form.weekday} onChange={set('weekday')}>
            {WEEKDAY_NAMES.slice(1).map((name, i) => (
              <option key={name} value={i + 1}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Od godziny *
          <select value={form.startsAtLocal} onChange={set('startsAtLocal')}>
            {TIME_OPTIONS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          Do godziny *
          <select value={form.endsAtLocal} onChange={set('endsAtLocal')}>
            {END_TIME_OPTIONS.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label>
          Obowiązuje od *
          <input type="date" value={form.validFrom} onChange={set('validFrom')} required />
        </label>
        <label>
          Obowiązuje do *
          <input type="date" value={form.validUntil} min={form.validFrom} onChange={set('validUntil')} required />
        </label>
        <label>
          Liczba uczestników
          <input value={form.participantsCount} onChange={set('participantsCount')} inputMode="numeric" />
        </label>
        <p className="muted span-2">Cena: 0,00 zł — rezerwacje są bezpłatne.</p>
        <div className="span-2">
          <ErrorBox message={error} />
          {conflicts.length > 0 && (
            <div className="conflicts">
              Kolidujące terminy:
              <ul>
                {conflicts.map((c) => <li key={c.startsAt}>{formatDate(c.startsAt.slice(0, 10))}</li>)}
              </ul>
              Zmień godziny lub zakres dat, albo najpierw anuluj kolidujące rezerwacje.
            </div>
          )}
          {info && <p className="success">{info}</p>}
        </div>
        <div className="actions span-2">
          <button type="submit" disabled={saving}>
            {saving ? 'Sprawdzanie i zapis…' : 'Utwórz serię'}
          </button>
        </div>
      </form>

      <h3>Serie</h3>
      <ErrorBox message={load.error} />
      {load.loading && <p className="muted">Ładowanie…</p>}
      {seriesList && (
        <table>
          <thead>
            <tr>
              <th>Firma</th>
              <th>Obiekt</th>
              <th>Termin</th>
              <th>Okres</th>
              <th>Osób</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {seriesList.length === 0 && (
              <tr>
                <td colSpan={7} className="muted">Brak serii.</td>
              </tr>
            )}
            {seriesList.map((s) => (
              <tr key={s.id} className={s.status === 'ACTIVE' ? '' : 'row-inactive'}>
                <td>{s.companyName ?? '—'}</td>
                <td>{s.facilityName}</td>
                <td>{WEEKDAY_NAMES[s.weekday]} {s.startsAtLocal}–{s.endsAtLocal}</td>
                <td>{formatDate(s.validFrom)} – {formatDate(s.validUntil)}</td>
                <td>{s.participantsCount ?? '—'}</td>
                <td>{s.status === 'ACTIVE' ? 'Aktywna' : 'Anulowana'}</td>
                <td className="actions">
                  {s.status === 'ACTIVE' && (
                    <button type="button" className="btn-danger" onClick={() => handleCancel(s)}>
                      Anuluj serię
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
