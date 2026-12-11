import { useState } from 'react';
import { Link, useParams } from 'react-router';
import * as api from '../../api/endpoints';
import { useAuth } from '../../auth/AuthContext';
import { ErrorBox, Layout, Tabs } from '../../components/Layout';
import { useLoad } from '../../lib/useLoad';
import { DashboardSection } from '../dashboard/DashboardSection';
import { AccessLogsSection } from '../access/AccessLogsSection';
import { SchoolFacilitiesSection } from './FacilitiesSection';
import { WeekCalendar } from './WeekCalendar';
import { CompanySeriesSection } from './CompanySeriesSection';
import { OperatorsSection } from './OperatorsSection';
import { ReservationsSection } from './ReservationsSection';

type Tab = 'dashboard' | 'facilities' | 'calendar' | 'reservations' | 'access' | 'operators' | 'companies';

// Panel szkoły. Dyrektor widzi swoją placówkę; MOSiR wchodzi do dowolnej przez /mosir/schools/:schoolId
// i ma te same uprawnienia co dyrektor (ARCHITECTURE §4 — MOSiR ma uprawnienia nadrzędne).
export function SchoolPage() {
  const { user } = useAuth();
  const params = useParams();
  const isMosir = user?.role === 'MOSIR_ADMIN';
  const schoolId = (isMosir ? params.schoolId : user?.schoolId) ?? '';
  const [tab, setTab] = useState<Tab>('dashboard');
  const { data: allFacilities, error, loading, reload: reloadFacilities } = useLoad(
    () => api.listSchoolFacilities(schoolId),
    [schoolId],
  );
  const { data: school } = useLoad(() => (isMosir && schoolId ? api.getSchool(schoolId) : Promise.resolve(null)), [schoolId, isMosir]);
  const facilities = (allFacilities ?? []).filter((f) => f.isActive);

  return (
    <Layout title={school ? `Panel szkoły — ${school.name}` : 'Panel szkoły'}>
      {isMosir && (
        <p className="mosir-bar">
          <Link to="/mosir">← Panel MOSiR</Link>
          <span className="badge">Zarządzasz jako MOSiR</span>
        </p>
      )}
      <Tabs
        tabs={[
          { id: 'dashboard', label: 'Pulpit' },
          { id: 'facilities', label: 'Obiekty sportowe' },
          { id: 'calendar', label: 'Kalendarz dostępności' },
          { id: 'reservations', label: 'Rezerwacje' },
          { id: 'access', label: 'Logi wejść' },
          { id: 'operators', label: 'Operatorzy wejścia' },
          { id: 'companies', label: 'Rezerwacje firmowe' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {!schoolId && <ErrorBox message="Konto nie jest przypisane do żadnej placówki." />}
      <ErrorBox message={error} />
      {loading && <p className="muted">Ładowanie…</p>}
      {schoolId && allFacilities && (
        <>
          {tab === 'dashboard' && (
            <DashboardSection
              scope={{ kind: 'school', schoolId }}
              actions={[
                { label: 'Obiekty sportowe', onClick: () => setTab('facilities') },
                { label: 'Kalendarz dostępności', onClick: () => setTab('calendar') },
                { label: 'Rezerwacje', onClick: () => setTab('reservations') },
                { label: 'Logi wejść', onClick: () => setTab('access') },
                { label: 'Operatorzy wejścia', onClick: () => setTab('operators') },
                { label: 'Rezerwacje firmowe', onClick: () => setTab('companies') },
              ]}
            />
          )}
          {tab === 'facilities' && (
            <SchoolFacilitiesSection schoolId={schoolId} schoolName={school?.name} onChanged={reloadFacilities} />
          )}
          {tab === 'calendar' && <WeekCalendar schoolId={schoolId} facilities={facilities} />}
          {tab === 'reservations' && <ReservationsSection schoolId={schoolId} facilities={facilities} />}
          {tab === 'access' && <AccessLogsSection facilities={facilities} />}
          {tab === 'operators' && <OperatorsSection schoolId={schoolId} />}
          {tab === 'companies' && <CompanySeriesSection facilities={facilities} />}
        </>
      )}
    </Layout>
  );
}
