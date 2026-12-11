import { useState } from 'react';
import { errorMessage } from '../../api/client';
import * as api from '../../api/endpoints';
import { FacilityForm } from '../../components/FacilityForm';
import { FacilityIconTile } from '../../components/FacilityIcon';
import { ErrorBox } from '../../components/Layout';
import { FACILITY_TYPE_LABELS } from '../../lib/facility';
import { useLoad } from '../../lib/useLoad';
import type { Facility } from '../../types';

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
          key={editing === 'new' ? 'new' : editing.id}
          facility={editing === 'new' ? null : editing}
          schools={schools}
          defaultSchoolId={schoolFilter}
          lockSchool={editing !== 'new'}
          onSubmit={async (selectedSchoolId, input) => {
            if (editing === 'new') await api.createFacility(selectedSchoolId, input);
            else await api.updateFacility(editing.id, input);
          }}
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
