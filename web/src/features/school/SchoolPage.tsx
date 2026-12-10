import { useState } from 'react';
import * as api from '../../api/endpoints';
import { useAuth } from '../../auth/AuthContext';
import { ErrorBox, Layout, Tabs } from '../../components/Layout';
import { useLoad } from '../../lib/useLoad';
import { WeekCalendar } from './WeekCalendar';
import { CompanySeriesSection } from './CompanySeriesSection';
import { OperatorsSection } from './OperatorsSection';
import { ReservationsSection } from './ReservationsSection';

type Tab = 'calendar' | 'reservations' | 'operators' | 'companies';

export function SchoolPage() {
  const { user } = useAuth();
  const schoolId = user?.schoolId ?? '';
  const [tab, setTab] = useState<Tab>('calendar');
  const { data: allFacilities, error, loading } = useLoad(() => api.listSchoolFacilities(schoolId), [schoolId]);
  const facilities = (allFacilities ?? []).filter((f) => f.isActive);

  return (
    <Layout title="Panel szkoły">
      <Tabs
        tabs={[
          { id: 'calendar', label: 'Kalendarz dostępności' },
          { id: 'reservations', label: 'Rezerwacje' },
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
          {tab === 'calendar' && <WeekCalendar schoolId={schoolId} facilities={facilities} />}
          {tab === 'reservations' && <ReservationsSection schoolId={schoolId} facilities={facilities} />}
          {tab === 'operators' && <OperatorsSection schoolId={schoolId} />}
          {tab === 'companies' && <CompanySeriesSection facilities={facilities} />}
        </>
      )}
    </Layout>
  );
}
