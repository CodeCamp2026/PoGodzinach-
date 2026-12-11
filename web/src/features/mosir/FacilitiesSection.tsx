import { useState, type FormEvent } from 'react';
import { errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { FacilityIconTile } from '../../components/FacilityIcon';
import { ErrorBox } from '../../components/Layout';
import { numberToField, parseOptionalNumber, validateCoordinates } from '../../lib/form';
import { useLoad } from '../../lib/useLoad';
import type { Facility, FacilityType, School } from '../../types';

export const FACILITY_TYPE_LABELS: Record<FacilityType, string> = {
  PITCH: 'Boisko',
  POOL: 'Basen',
  GYM: 'Sala gimnastyczna',
  COURT: 'Kort',
  OTHER: 'Inny',
};

// W-004: obiekty — lista, dodawanie do placówki, edycja, dezaktywacja.
// Z `schoolId` pokazuje tylko obiekty tej szkoły (rozwinięty wiersz w zakładce „Placówki”)
// i dodaje obiekty od razu do niej, bez wyboru placówki.
export function FacilitiesSection({ schoolId, startAdding = false }: { schoolId?: string; startAdding?: boolean } = {}) {
  const load = useLoad(() => Promise.all([api.listAllFacilities(), api.listSchools()]), []);
  const [schoolFilter, setSchoolFilter] = useState(schoolId ?? '');
  const [editing, setEditing] = useState<Facility | 'new' | null>(startAdding ? 'new' : null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [facilities, allSchools] = load.data ?? [[], []];
  const schools = schoolId ? allSchools.filter((s) => s.id === schoolId) : allSchools;
  const schoolName = (id: string) => schools.find((s) => s.id === id)?.name ?? '—';
  const visible = facilities.filter((f) => !schoolFilter || f.schoolId === schoolFilter);

  async function handleDeactivate(facility: Facility) {
    if (!confirm(`Dezaktywować obiekt „${facility.name}”? Zniknie z mapy i nie będzie można go rezerwować.`)) return;
    setActionError(null);
    try {
      await api.deactivateFacility(facility.id);
      void load.reload();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  }

  return (
    <section>
      <div className="section-header">
        {schoolId ? <h3>Obiekty sportowe szkoły</h3> : <h2>Obiekty</h2>}
        {!schoolId && (
          <label className="inline">
            Placówka
            <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)}>
              <option value="">Wszystkie</option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </label>
        )}
        <button type="button" onClick={() => setEditing('new')} disabled={schools.length === 0}>
          Dodaj obiekt
        </button>
      </div>

      {editing && load.data && (
        <FacilityForm
          facility={editing === 'new' ? null : editing}
          schools={schools}
          defaultSchoolId={schoolFilter}
          onCancel={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load.reload();
          }}
        />
      )}

      <ErrorBox message={load.error ?? actionError} />
      {load.loading && <p className="muted">Ładowanie…</p>}
      {load.data && (
        <table>
          <thead>
            <tr>
              <th>Nazwa</th>
              <th>Typ</th>
              {!schoolId && <th>Placówka</th>}
              <th>Pojemność</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 && (
              <tr>
                <td colSpan={schoolId ? 5 : 6} className="muted">
                  {schoolId ? 'Ta szkoła nie ma jeszcze obiektów — dodaj pierwszy.' : 'Brak obiektów.'}
                </td>
              </tr>
            )}
            {visible.map((f) => (
              <tr key={f.id} className={f.isActive ? '' : 'row-inactive'}>
                <td>{f.name}</td>
                <td>
                  <span className="type-cell">
                    <FacilityIconTile type={f.type} size={32} />
                    {FACILITY_TYPE_LABELS[f.type]}
                  </span>
                </td>
                {!schoolId && <td>{schoolName(f.schoolId)}</td>}
                <td>{f.capacity ?? '—'}</td>
                <td>{f.isActive ? <span className="badge badge-ok">aktywny</span> : <span className="badge">nieaktywny</span>}</td>
                <td className="actions">
                  <button type="button" className="btn-secondary" onClick={() => setEditing(f)}>
                    Edytuj
                  </button>
                  {f.isActive && (
                    <button type="button" className="btn-danger" onClick={() => handleDeactivate(f)}>
                      Dezaktywuj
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

function FacilityForm({
  facility,
  schools,
  defaultSchoolId,
  onCancel,
  onSaved,
}: {
  facility: Facility | null;
  schools: School[];
  defaultSchoolId: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [schoolId, setSchoolId] = useState(facility?.schoolId ?? (defaultSchoolId || schools[0]?.id || ''));
  const [name, setName] = useState(facility?.name ?? '');
  const [type, setType] = useState<FacilityType>(facility?.type ?? 'PITCH');
  const [description, setDescription] = useState(facility?.description ?? '');
  const [capacity, setCapacity] = useState(numberToField(facility?.capacity ?? null));
  const [lat, setLat] = useState(numberToField(facility?.latitude ?? null));
  const [lng, setLng] = useState(numberToField(facility?.longitude ?? null));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cap = parseOptionalNumber(capacity);
    const latitude = parseOptionalNumber(lat);
    const longitude = parseOptionalNumber(lng);
    if (!name.trim()) return setError('Nazwa jest wymagana.');
    if (cap === 'invalid' || (cap !== null && (cap < 1 || !Number.isInteger(cap)))) {
      return setError('Pojemność musi być dodatnią liczbą całkowitą.');
    }
    const coordError = validateCoordinates(latitude, longitude);
    if (coordError) return setError(coordError);

    const input = {
      name: name.trim(),
      type,
      description: description.trim() || null,
      capacity: cap,
      latitude: latitude as number | null,
      longitude: longitude as number | null,
    };
    setSaving(true);
    setError(null);
    try {
      if (facility) await api.updateFacility(facility.id, input);
      else await api.createFacility(schoolId, input);
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card form-grid" onSubmit={handleSubmit}>
      <h3>{facility ? `Edycja: ${facility.name}` : 'Nowy obiekt'}</h3>
      <label>
        Placówka *
        <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)} disabled={facility !== null || schools.length === 1}>
          {schools.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </label>
      <label>
        Nazwa *
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label>
        Typ *
        <select value={type} onChange={(e) => setType(e.target.value as FacilityType)}>
          {Object.entries(FACILITY_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <label>
        Pojemność (osób)
        <input value={capacity} onChange={(e) => setCapacity(e.target.value)} inputMode="numeric" />
      </label>
      <label className="span-2">
        Opis
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
      </label>
      <label>
        Szerokość geogr.
        <input value={lat} onChange={(e) => setLat(e.target.value)} placeholder="domyślnie jak szkoła" />
      </label>
      <label>
        Długość geogr.
        <input value={lng} onChange={(e) => setLng(e.target.value)} placeholder="domyślnie jak szkoła" />
      </label>
      <ErrorBox message={error} />
      <div className="actions span-2">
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
