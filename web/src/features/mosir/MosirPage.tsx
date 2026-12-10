import { useState } from 'react';
import { Layout, Tabs } from '../../components/Layout';
import { FacilitiesSection } from './FacilitiesSection';
import { SchoolsSection } from './SchoolsSection';

type Tab = 'schools' | 'facilities';

export function MosirPage() {
  const [tab, setTab] = useState<Tab>('schools');
  return (
    <Layout title="Panel MOSiR">
      <Tabs
        tabs={[
          { id: 'schools', label: 'Placówki' },
          { id: 'facilities', label: 'Obiekty' },
        ]}
        active={tab}
        onChange={setTab}
      />
      {tab === 'schools' ? <SchoolsSection /> : <FacilitiesSection />}
    </Layout>
  );
}
