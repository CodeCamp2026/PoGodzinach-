import { useState } from 'react';
import * as api from '../../api/endpoints';
import { FacilityForm } from '../../components/FacilityForm';
import { FacilityIconTile } from '../../components/FacilityIcon';
import { ErrorBox } from '../../components/Layout';
import { FACILITY_TYPE_LABELS } from '../../lib/facility';
import { useLoad } from '../../lib/useLoad';

// Dyrektor dodaje nowe obiekty sportowe wyłącznie do swojej placówki.
// Lista pokazuje też obiekty nieaktywne, żeby szkoła wiedziała, co już istnieje.
export function SchoolFacilitiesSection({
  schoolId,
  schoolName,
  onChanged,
}: {
  schoolId: string;
  schoolName?: string;
  onChanged: () => void;
}) {
  const load = useLoad(() => api.listSchoolFacilities(schoolId), [schoolId]);
  const [adding, setAdding] = useState(false);

  return (
    <section>
      <div className="section-header">
        <h2>Obiekty sportowe</h2>
        <button type="button" onClick={() => setAdding(true)}>
          Dodaj obiekt
        </button>
      </div>
      <p className="muted">
        Dodajesz obiekty tylko do swojej placówki. Po zapisaniu ustawisz ich dostępność w kalendarzu.
      </p>

      {adding && (
        <FacilityForm
          schools={[{ id: schoolId, name: schoolName ?? 'Twoja placówka' }]}
          defaultSchoolId={schoolId}
          lockSchool
          onSubmit={async (selectedSchoolId, input) => {
            await api.createSchoolFacility(selectedSchoolId, input);
          }}
          onCancel={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            void load.reload();
            onChanged();
          }}
        />
      )}

      <ErrorBox message={load.error} />
      {load.loading && <p className="muted">Ładowanie…</p>}
      {load.data && (
        <table>
          <thead>
            <tr>
              <th>Nazwa</th>
              <th>Typ</th>
              <th>Pojemność</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {load.data.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">Ta szkoła nie ma jeszcze obiektów — dodaj pierwszy.</td>
              </tr>
            )}
            {load.data.map((f) => (
              <tr key={f.id} className={f.isActive ? '' : 'row-inactive'}>
                <td>{f.name}</td>
                <td>
                  <span className="type-cell">
                    <FacilityIconTile type={f.type} size={32} />
                    {FACILITY_TYPE_LABELS[f.type]}
                  </span>
                </td>
                <td>{f.capacity ?? '—'}</td>
                <td>{f.isActive ? <span className="badge badge-ok">aktywny</span> : <span className="badge">nieaktywny</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
