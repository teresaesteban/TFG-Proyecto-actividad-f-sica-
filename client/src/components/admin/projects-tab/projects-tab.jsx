import { useState } from 'react';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog/confirm-dialog';
import { DataTable } from '@/components/ui/data-table/data-table';
import { EntityForm } from '@/components/ui/entity-form/entity-form';
import { QueryState } from '@/components/ui/query-state/query-state';
import { PROJECT_FIELDS } from '@/constants/forms';
import { useFlashMessage } from '@/hooks/use-flash-message';
import { useCreateProject, useDeactivateProject, useProjects } from '@/hooks/use-projects';

export function ProjectsTab() {
  const projectsQuery = useProjects();
  const createProject = useCreateProject();
  const deactivateProject = useDeactivateProject();
  const { flash, success, error } = useFlashMessage();
  const [formOpen, setFormOpen] = useState(false);
  const [toDeactivate, setToDeactivate] = useState(null);

  const confirmDeactivate = () => {
    const target = toDeactivate;
    setToDeactivate(null);
    deactivateProject.mutate(target.IdP, { onSuccess: () => success('Proyecto dado de baja.'), onError: error });
  };

  const create = async (values) => {
    try {
      await createProject.mutateAsync(values);
      setFormOpen(false);
      success('Proyecto creado.');
    } catch (e) {
      error(e);
    }
  };

  const columns = [
    { key: 'Nombre', header: 'Nombre' },
    { key: 'Descripcion', header: 'Descripción' },
    { key: 'FechaInicio', header: 'Inicio' },
    { key: 'FechaFin', header: 'Fin', render: (p) => p.FechaFin ?? '—' },
    {
      key: 'acciones',
      header: 'Acciones',
      render: (p) =>
        !p.FechaBaja && (
          <Button size="sm" variant="danger" onClick={() => setToDeactivate(p)}>
            Baja
          </Button>
        ),
    },
  ];

  return (
    <>
      <div>
        <Button onClick={() => setFormOpen(true)}>Nuevo proyecto</Button>
      </div>
      {flash && <Alert variant={flash.variant}>{flash.text}</Alert>}
      {formOpen && (
        <EntityForm fields={PROJECT_FIELDS} submitting={createProject.isPending} onSubmit={create} onCancel={() => setFormOpen(false)} />
      )}
      <QueryState query={projectsQuery}>
        <DataTable
          caption="Proyectos de investigación"
          columns={columns}
          rows={projectsQuery.data ?? []}
          getRowKey={(p) => p.IdP}
          isRowMuted={(p) => !!p.FechaBaja}
        />
      </QueryState>
      {toDeactivate && (
        <ConfirmDialog
          title="Dar de baja"
          message={`¿Dar de baja el proyecto «${toDeactivate.Nombre}»? Sus datos se conservan.`}
          confirmLabel="Dar de baja"
          onConfirm={confirmDeactivate}
          onCancel={() => setToDeactivate(null)}
        />
      )}
    </>
  );
}
