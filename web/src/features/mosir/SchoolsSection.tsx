import { Fragment, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { FacilitiesSection } from './FacilitiesSection';
import { AddressLocationField } from './AddressLocationField';
import type { Point } from './LocationMap';
import { formatDateTime } from '../../lib/time';
import { useLoad } from '../../lib/useLoad';
import type { ActivationToken, School } from '../../types';

// W-003: placówki — lista, dodawanie, edycja, token aktywacyjny dyrektora (jeden na szkołę, nie na obiekt).
// Obiekty sportowe dodaje się w rozwiniętym wierszu szkoły (W-004).
export function SchoolsSection() {
  const { data: schools, error, loading, reload } = useLoad(api.listSchools, []);
  const [editing, setEditing] = useState<School | 'new' | null>(null);
  const [token, setToken] = useState<{ school: School; token: ActivationToken } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Rozwinięta szkoła z listą jej obiektów; `adding` — od razu otwórz formularz nowego obiektu.
  const [expanded, setExpanded] = useState<{ schoolId: string; adding: boolean } | null>(null);

  async function handleGenerateToken(school: School) {
    setActionError(null);
    try {
      setToken({ school, token: await api.generateActivationToken(school.id) });
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  return (
    <section>
      <div className="section-header">
        <h2>Placówki</h2>
        <button type="button" onClick={() => setEditing('new')}>
          Dodaj placówkę
        </button>
      </div>

      {editing && (
        <SchoolForm
          school={editing === 'new' ? null : editing}
          onCancel={() => setEditing(null)}
          onSaved={(saved, created) => {
            setEditing(null);
            void reload();
            // Po utworzeniu szkoły od razu przechodzimy do dodania jej pierwszego obiektu.
            if (created) setExpanded({ schoolId: saved.id, adding: true });
          }}
        />
      )}

      {token && (
        <div className="card notice">
          <h3>Token aktywacyjny — {token.school.name}</h3>
          <p>
            <code className="token">{token.token.activationToken}</code>
          </p>
          <p className="muted">
            Ważny do {formatDateTime(token.token.expiresAt)}. Token jest jednorazowy i dotyczy całej szkoły — dyrektor
            po aktywacji zarządza wszystkimi jej obiektami. Przekaż go dyrektorowi poza systemem. Po zamknięciu tego okna
            nie będzie można go ponownie wyświetlić.
          </p>
          <button type="button" className="btn-secondary" onClick={() => setToken(null)}>
            Zamknij
          </button>
        </div>
      )}

      <ErrorBox message={error ?? actionError} />
      {loading && <p className="muted">Ładowanie…</p>}
      {schools && (
        <table>
          <thead>
            <tr>
              <th>Nazwa</th>
              <th>Adres</th>
              <th>Współrzędne</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {schools.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">Brak placówek.</td>
              </tr>
            )}
            {schools.map((s) => (
              <Fragment key={s.id}>
              <tr>
                <td>{s.name}</td>
                <td>{s.address}</td>
                <td>{s.latitude !== null ? `${s.latitude}, ${s.longitude}` : '—'}</td>
                <td className="actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setExpanded(expanded?.schoolId === s.id ? null : { schoolId: s.id, adding: false })}
                  >
                    {expanded?.schoolId === s.id ? 'Zwiń obiekty' : 'Obiekty'}
                  </button>
                  <Link className="btn-nav" to={`/mosir/schools/${s.id}`}>
                    Zarządzaj
                  </Link>
                  <button type="button" className="btn-secondary" onClick={() => setEditing(s)}>
                    Edytuj
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => handleGenerateToken(s)}>
                    Token dla dyrektora
                  </button>
                </td>
              </tr>
              {expanded?.schoolId === s.id && (
                <tr className="row-expanded">
                  <td colSpan={4}>
                    <FacilitiesSection key={s.id} schoolId={s.id} startAdding={expanded.adding} />
                  </td>
                </tr>
              )}
              </Fragment>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function SchoolForm({
  school,
  onCancel,
  onSaved,
}: {
  school: School | null;
  onCancel: () => void;
  onSaved: (saved: School, created: boolean) => void;
}) {
  const [name, setName] = useState(school?.name ?? '');
  const [address, setAddress] = useState(school?.address ?? '');
  const [point, setPoint] = useState<Point | null>(
    school?.latitude != null && school.longitude != null ? { latitude: school.latitude, longitude: school.longitude } : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || !address.trim()) return setError('Nazwa i adres są wymagane.');

    const input = { name: name.trim(), address: address.trim(), latitude: point?.latitude ?? null, longitude: point?.longitude ?? null };
    setSaving(true);
    setError(null);
    try {
      if (school) onSaved(await api.updateSchool(school.id, input), false);
      else onSaved(await api.createSchool(input), true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <h3>{school ? `Edycja: ${school.name}` : 'Nowa placówka'}</h3>
      <label>
        Nazwa *
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <AddressLocationField address={address} point={point} onAddressChange={setAddress} onPointChange={setPoint} />
      <ErrorBox message={error} />
      <div className="actions">
        <button type="submit" disabled={saving}>
          {saving ? 'Zapisywanie…' : 'Zapisz'}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Anuluj
        </button>
      </div>
    </form>
  );
}
