import { useMemo, useState } from 'react';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog/confirm-dialog';
import { DataTable } from '@/components/ui/data-table/data-table';
import { EntityForm } from '@/components/ui/entity-form/entity-form';
import { QueryState } from '@/components/ui/query-state/query-state';
import { TextField } from '@/components/ui/text-field/text-field';
import { CENTER_FIELDS } from '@/constants/forms';
import { useCenters, useCreateCenter, useDeactivateCenter } from '@/hooks/use-centers';
import { useFlashMessage } from '@/hooks/use-flash-message';

export function CentersTab() {
  const centersQuery = useCenters();
  const createCenter = useCreateCenter();
  const deactivateCenter = useDeactivateCenter();
  const { flash, success, error } = useFlashMessage();
  const [formOpen, setFormOpen] = useState(false);
  const [toDeactivate, setToDeactivate] = useState(null);

  const confirmDeactivate = () => {
    const target = toDeactivate;
    setToDeactivate(null);
    deactivateCenter.mutate(target.IdC, { onSuccess: () => success('Centro dado de baja.'), onError: error });
  };
  const [filter, setFilter] = useState('');

  const filteredCenters = useMemo(() => {
    const rows = centersQuery.data ?? [];
    if (!filter) return rows;
    const q = filter.toLowerCase();
    return rows.filter(
      (c) =>
        c.CodigoCentro.toLowerCase().includes(q) || c.Nombre.toLowerCase().includes(q) || (c.Localidad || '').toLowerCase().includes(q),
    );
  }, [centersQuery.data, filter]);

  const create = async (values) => {
    try {
      await createCenter.mutateAsync(values);
      setFormOpen(false);
      success('Centro creado.');
    } catch (e) {
      error(e);
    }
  };

  const columns = [
    { key: 'CodigoCentro', header: 'Código' },
    { key: 'Nombre', header: 'Nombre' },
    { key: 'Localidad', header: 'Localidad' },
    { key: 'estado', header: 'Estado', render: (c) => (c.FechaBaja ? 'Baja' : 'Alta') },
    {
      key: 'acciones',
      header: 'Acciones',
      render: (c) =>
        !c.FechaBaja && (
          <Button size="sm" variant="danger" onClick={() => setToDeactivate(c)}>
            Baja
          </Button>
        ),
    },
  ];

  return (
    <>
      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'end', flexWrap: 'wrap' }}>
        <Button onClick={() => setFormOpen(true)}>Alta de centro</Button>
        <TextField label="Filtrar por código o nombre" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      {flash && <Alert variant={flash.variant}>{flash.text}</Alert>}
      {formOpen && (
        <EntityForm fields={CENTER_FIELDS} submitting={createCenter.isPending} onSubmit={create} onCancel={() => setFormOpen(false)} />
      )}
      <QueryState query={centersQuery}>
        <DataTable caption="Centros" columns={columns} rows={filteredCenters} getRowKey={(c) => c.IdC} isRowMuted={(c) => !!c.FechaBaja} />
      </QueryState>
      {toDeactivate && (
        <ConfirmDialog
          title="Dar de baja"
          message={`¿Dar de baja el centro «${toDeactivate.Nombre}»? Sus datos se conservan; dejará de aparecer en las altas.`}
          confirmLabel="Dar de baja"
          onConfirm={confirmDeactivate}
          onCancel={() => setToDeactivate(null)}
        />
      )}
    </>
  );
}
