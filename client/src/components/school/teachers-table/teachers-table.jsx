import { Button } from '@/components/ui/button/button';
import { DataTable } from '@/components/ui/data-table/data-table';

export function TeachersTable({ teachers, groups, onDeactivate, onAssignGroups, onResetPassword }) {
  const groupLabel = (ids) => {
    if (!ids?.length) return '—';
    return ids
      .map((id) => {
        const g = groups?.find((gr) => gr.IdGr === id);
        return g ? `${g.Curso} ${g.Etiqueta}` : id;
      })
      .join(', ');
  };

  const columns = [
    { key: 'nombre', header: 'Nombre', render: (t) => `${t.Nombre} ${t.Apellido1} ${t.Apellido2}` },
    { key: 'NIF', header: 'NIF' },
    { key: 'grupos', header: 'Grupos', render: (t) => groupLabel(t.grupos) },
    { key: 'estado', header: 'Estado', render: (t) => (t.FechaBaja ? 'Baja' : 'Alta') },
    {
      key: 'acciones',
      header: 'Acciones',
      render: (t) =>
        !t.FechaBaja && (
          <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <Button size="sm" onClick={() => onAssignGroups(t)}>
              Grupos
            </Button>
            <Button size="sm" variant="secondary" onClick={() => onResetPassword(t)}>
              Contraseña
            </Button>
            <Button size="sm" variant="danger" onClick={() => onDeactivate(t)}>
              Baja
            </Button>
          </span>
        ),
    },
  ];
  return <DataTable caption="Docentes" columns={columns} rows={teachers} getRowKey={(t) => t.IdPA} isRowMuted={(t) => !!t.FechaBaja} />;
}
