import { useState } from 'react';
import * as api from '../../api/endpoints';
import { ErrorBox } from '../../components/Layout';
import { useLoad } from '../../lib/useLoad';
import { AccessLogsSection } from '../access/AccessLogsSection';

// MOSiR widzi logi dowolnej placówki. Endpoint logów wymaga konkretnego obiektu,
// dlatego najpierw wybieramy szkołę, a potem obiekt (roboczo pierwszy aktywny).
export function MosirAccessLogsSection() {
  const load = useLoad(() => Promise.all([api.listSchools(), api.listAllFacilities()]), []);
  const [schoolId, setSchoolId] = useState('');
  const [schools, allFacilities] = load.data ?? [[], []];
  const facilities = allFacilities.filter((f) => f.schoolId === schoolId && f.isActive);

  return (
    <section>
      <div className="section-header">
        <h2>Logi wejść i wyjść</h2>
        <label className="inline">
          Placówka
          <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
            <option value="">Wybierz placówkę</option>
            {schools.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
      </div>

      <ErrorBox message={load.error} />
      {load.loading && <p className="muted">Ładowanie…</p>}
      {!load.loading && !schoolId && (
        <p className="muted">Wybierz placówkę, aby zobaczyć logi wejść i wyjść jej obiektów.</p>
      )}
      {schoolId && <AccessLogsSection key={schoolId} facilities={facilities} heading={false} />}
    </section>
  );
}
