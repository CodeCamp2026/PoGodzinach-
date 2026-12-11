import { lazy, Suspense, useState } from 'react';
import { Layout, Tabs } from '../../components/Layout';
import { DashboardSection } from '../dashboard/DashboardSection';
import { MosirAccessLogsSection } from './AccessLogsSection';
import { FacilitiesSection } from './FacilitiesSection';
import { SchoolsSection } from './SchoolsSection';

// Mapa (MapLibre ~1 MB) ładuje się dopiero po otwarciu zakładki.
const MapSection = lazy(() => import('./MapSection'));

type Tab = 'dashboard' | 'schools' | 'facilities' | 'access' | 'map';

export function MosirPage() {
  const [tab, setTab] = useState<Tab>('dashboard');
  return (
    <Layout title="Panel MOSiR">
      <p className="mosir-bar">
        <span className="muted">MOSiR ma pełne uprawnienia: „Zarządzaj” otwiera panel szkoły jak dyrektor.</span>
      </p>
      <Tabs
        tabs={[
          { id: 'dashboard', label: 'Pulpit' },
          { id: 'schools', label: 'Placówki' },
          { id: 'facilities', label: 'Obiekty' },
          { id: 'access', label: 'Logi wejść' },
          { id: 'map', label: 'Mapa' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'dashboard' && (
        <DashboardSection
          scope={{ kind: 'mosir' }}
          actions={[
            { label: 'Placówki', onClick: () => setTab('schools') },
            { label: 'Obiekty', onClick: () => setTab('facilities') },
            { label: 'Logi wejść', onClick: () => setTab('access') },
            { label: 'Mapa obiektów', onClick: () => setTab('map') },
          ]}
        />
      )}
      {tab === 'schools' && <SchoolsSection />}
      {tab === 'facilities' && <FacilitiesSection />}
      {tab === 'access' && <MosirAccessLogsSection />}
      {tab === 'map' && (
        <Suspense fallback={<p className="muted">Ładowanie mapy…</p>}>
          <MapSection />
        </Suspense>
      )}
    </Layout>
  );
}
