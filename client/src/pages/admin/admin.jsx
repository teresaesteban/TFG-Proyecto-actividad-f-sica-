import { useState } from 'react';
import { ActivitiesTab } from '@/components/admin/activities-tab/activities-tab';
import { AuditTab } from '@/components/admin/audit-tab/audit-tab';
import { CentersTab } from '@/components/admin/centers-tab/centers-tab';
import { ImportTab } from '@/components/admin/import-tab/import-tab';
import { ProjectsTab } from '@/components/admin/projects-tab/projects-tab';
import { ReferencesTab } from '@/components/admin/references-tab/references-tab';
import { UsersTab } from '@/components/admin/users-tab/users-tab';
import { Card } from '@/components/ui/card/card';
import { Tabs } from '@/components/ui/tabs/tabs';

const TABS = [
  { id: 'centros', label: 'Centros', Panel: CentersTab },
  { id: 'usuarios', label: 'Usuarios', Panel: UsersTab },
  { id: 'pruebas', label: 'Catálogo de pruebas', Panel: ActivitiesTab },
  { id: 'referencias', label: 'Tablas de referencia', Panel: ReferencesTab },
  { id: 'proyectos', label: 'Proyectos', Panel: ProjectsTab },
  { id: 'importar', label: 'Importar CSV', Panel: ImportTab },
  { id: 'auditoria', label: 'Auditoría', Panel: AuditTab },
];

export default function AdminPage() {
  const [active, setActive] = useState(TABS[0].id);
  const { Panel } = TABS.find((tab) => tab.id === active);
  return (
    <Card title="Administración técnica">
      <Tabs label="Administración técnica" tabs={TABS} active={active} onChange={setActive}>
        <Panel />
      </Tabs>
    </Card>
  );
}
