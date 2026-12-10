import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { numberToField, parseOptionalNumber, validateCoordinates } from '../../lib/form';
import { formatDateTime } from '../../lib/time';
import { useLoad } from '../../lib/useLoad';
import type { ActivationToken, School } from '../../types';

// W-003: placówki — lista, dodawanie, edycja, token aktywacyjny dyrektora.
export function SchoolsSection() {
  const { data: schools, error, loading, reload } = useLoad(api.listSchools, []);
  const [editing, setEditing] = useState<School | 'new' | null>(null);
  const [token, setToken] = useState<{ school: School; token: ActivationToken } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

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
          onSaved={() => {
            setEditing(null);
            void reload();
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
            Ważny do {formatDateTime(token.token.expiresAt)}. Token jest jednorazowy — przekaż go dyrektorowi poza
            systemem. Po zamknięciu tego okna nie będzie można go ponownie wyświetlić.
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
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.address}</td>
                <td>{s.latitude !== null ? `${s.latitude}, ${s.longitude}` : '—'}</td>
                <td className="actions">
                  <button type="button" className="btn-secondary" onClick={() => setEditing(s)}>
                    Edytuj
                  </button>
                  <button type="button" className="btn-secondary" onClick={() => handleGenerateToken(s)}>
                    Token dla dyrektora
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function SchoolForm({ school, onCancel, onSaved }: { school: School | null; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(school?.name ?? '');
  const [address, setAddress] = useState(school?.address ?? '');
  const [lat, setLat] = useState(numberToField(school?.latitude ?? null));
  const [lng, setLng] = useState(numberToField(school?.longitude ?? null));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const latitude = parseOptionalNumber(lat);
    const longitude = parseOptionalNumber(lng);
    const coordError = validateCoordinates(latitude, longitude);
    if (!name.trim() || !address.trim()) return setError('Nazwa i adres są wymagane.');
    if (coordError) return setError(coordError);

    const input = { name: name.trim(), address: address.trim(), latitude: latitude as number | null, longitude: longitude as number | null };
    setSaving(true);
    setError(null);
    try {
      if (school) await api.updateSchool(school.id, input);
      else await api.createSchool(input);
      onSaved();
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
      <label>
        Adres *
        <input value={address} onChange={(e) => setAddress(e.target.value)} required />
      </label>
      <label>
        Szerokość geogr.
        <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="51.246" />
      </label>
      <label>
        Długość geogr.
        <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="22.568" />
      </label>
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
