import { useMemo, useState } from 'react';
import { CredentialNotice } from '@/components/school/credential-notice/credential-notice';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog/confirm-dialog';
import { DataTable } from '@/components/ui/data-table/data-table';
import { EntityForm } from '@/components/ui/entity-form/entity-form';
import { QueryState } from '@/components/ui/query-state/query-state';
import { TextField } from '@/components/ui/text-field/text-field';
import { PROFILE_LABELS, PROFILES } from '@/constants/profiles';
import { useCenters } from '@/hooks/use-centers';
import { useFlashMessage } from '@/hooks/use-flash-message';
import { useCreateUser, useDeactivateUser, useResetUserPassword, useUsers } from '@/hooks/use-users';
import { rules } from '@/utils/validators';

// Perfiles que da de alta Administración (docentes: Dirección; familias: se registran con su código).
const CREATABLE = [PROFILES.DIRECTION, PROFILES.RESEARCH, PROFILES.ADMIN, PROFILES.EDUCATION_ADMIN];

export function UsersTab() {
  const usersQuery = useUsers();
  const centersQuery = useCenters();
  const createUser = useCreateUser();
  const resetPassword = useResetUserPassword();
  const deactivateUser = useDeactivateUser();
  const { flash, success, error } = useFlashMessage();
  const [formOpen, setFormOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const [credential, setCredential] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const activeCenters = (centersQuery.data ?? []).filter((c) => !c.FechaBaja);
  const fields = [
    { name: 'perfil', label: 'Perfil', type: 'select', options: CREATABLE.map((p) => ({ value: p, label: PROFILE_LABELS[p] })) },
    { name: 'nombre', label: 'Nombre', required: true, rules: [rules.minLength(2), rules.maxLength(120)] },
    { name: 'correo', label: 'Correo', type: 'email', required: true },
    {
      name: 'idC',
      label: 'Centro (solo Dirección)',
      type: 'select',
      rules: [(value, values) => (values.perfil === PROFILES.DIRECTION && !value ? 'Elige el centro que dirige' : '')],
      options: [
        { value: '', label: '—' },
        ...activeCenters.map((c) => ({ value: String(c.IdC), label: `${c.Nombre} (${c.CodigoCentro})` })),
      ],
    },
  ];

  const rows = useMemo(() => {
    const all = usersQuery.data ?? [];
    const q = filter.trim().toLowerCase();
    if (!q) return all;
    return all.filter((u) => [u.Correo, u.Nombre, u.Centro, PROFILE_LABELS[u.Perfil]].some((v) => (v ?? '').toLowerCase().includes(q)));
  }, [usersQuery.data, filter]);

  const create = async (values) => {
    try {
      const payload = { perfil: values.perfil, nombre: values.nombre, correo: values.correo };
      if (values.perfil === PROFILES.DIRECTION) payload.idC = Number(values.idC);
      const result = await createUser.mutateAsync(payload);
      setFormOpen(false);
      success('Cuenta creada.');
      setCredential({ correo: values.correo, contrasena: result.contrasenaInicial });
    } catch (e) {
      error(e);
    }
  };

  const runConfirmed = async () => {
    const { action, user } = confirm;
    setConfirm(null);
    try {
      if (action === 'reset') {
        const result = await resetPassword.mutateAsync(user.IdU);
        setCredential({ correo: user.Correo, contrasena: result.contrasena });
      } else {
        await deactivateUser.mutateAsync(user.IdU);
        success(`${user.Correo} dado de baja.`);
      }
    } catch (e) {
      error(e);
    }
  };

  const columns = [
    { key: 'Nombre', header: 'Nombre' },
    { key: 'Correo', header: 'Correo' },
    { key: 'Perfil', header: 'Perfil', render: (u) => PROFILE_LABELS[u.Perfil] ?? u.Perfil },
    { key: 'Centro', header: 'Centro', render: (u) => u.Centro ?? '—' },
    { key: 'estado', header: 'Estado', render: (u) => (u.FechaBaja ? 'Baja' : 'Alta') },
    {
      key: 'acciones',
      header: 'Acciones',
      render: (u) =>
        !u.FechaBaja && (
          <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <Button size="sm" variant="secondary" onClick={() => setConfirm({ action: 'reset', user: u })}>
              Contraseña
            </Button>
            {u.Perfil !== PROFILES.TEACHER && (
              <Button size="sm" variant="danger" onClick={() => setConfirm({ action: 'baja', user: u })}>
                Baja
              </Button>
            )}
          </span>
        ),
    },
  ];

  return (
    <>
      <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'end', flexWrap: 'wrap' }}>
        <Button onClick={() => setFormOpen(true)}>Alta de usuario</Button>
        <TextField label="Buscar por nombre, correo, perfil o centro" value={filter} onChange={(e) => setFilter(e.target.value)} />
      </div>
      <p className="help-text">
        Aquí se crean las cuentas de Dirección, Investigación y Administración. Los docentes los da de alta la Dirección de su centro y las
        familias se registran con el código que les da el centro.
      </p>
      {flash && <Alert variant={flash.variant}>{flash.text}</Alert>}
      {formOpen && <EntityForm fields={fields} submitting={createUser.isPending} onSubmit={create} onCancel={() => setFormOpen(false)} />}
      <QueryState query={usersQuery}>
        <DataTable caption="Usuarios" columns={columns} rows={rows} getRowKey={(u) => u.IdU} isRowMuted={(u) => !!u.FechaBaja} />
      </QueryState>
      {confirm && (
        <ConfirmDialog
          title={confirm.action === 'reset' ? 'Restablecer contraseña' : 'Dar de baja'}
          message={
            confirm.action === 'reset'
              ? `Se generará una contraseña nueva para ${confirm.user.Correo} y la actual dejará de valer.`
              : `${confirm.user.Correo} ya no podrá entrar en ARAFIT.`
          }
          confirmLabel={confirm.action === 'reset' ? 'Generar contraseña' : 'Dar de baja'}
          onConfirm={runConfirmed}
          onCancel={() => setConfirm(null)}
        />
      )}
      {credential && <CredentialNotice {...credential} listName="la lista de usuarios" onClose={() => setCredential(null)} />}
    </>
  );
}
