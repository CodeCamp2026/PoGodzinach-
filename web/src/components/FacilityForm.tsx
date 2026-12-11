import { useState, type FormEvent } from 'react';
import { errorMessage } from '../api/client';
import { ErrorBox } from './Layout';
import { FACILITY_TYPE_LABELS } from '../lib/facility';
import { numberToField, parseOptionalNumber, validateCoordinates } from '../lib/form';
import type { Facility, FacilityInput, FacilityType } from '../types';

interface SchoolOption {
  id: string;
  name: string;
}

/**
 * Wspólny formularz obiektu sportowego dla panelu MOSiR i panelu szkoły.
 * Samo zapisuje dane przez `onSubmit`, dzięki czemu oba panele używają
 * tych samych pól i walidacji, ale różnych endpointów API.
 */
export function FacilityForm({
  facility = null,
  schools,
  defaultSchoolId = '',
  lockSchool = false,
  onSubmit,
  onSaved,
  onCancel,
}: {
  facility?: Facility | null;
  schools: SchoolOption[];
  defaultSchoolId?: string;
  lockSchool?: boolean;
  onSubmit: (schoolId: string, input: FacilityInput) => Promise<void>;
  onSaved: () => void;
  onCancel: () => void;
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

    const input: FacilityInput = {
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
      await onSubmit(schoolId, input);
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
        <select
          value={schoolId}
          onChange={(e) => setSchoolId(e.target.value)}
          disabled={facility !== null || lockSchool || schools.length === 1}
        >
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
