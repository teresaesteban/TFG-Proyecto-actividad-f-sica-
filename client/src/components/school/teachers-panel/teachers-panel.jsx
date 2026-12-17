import { useState } from 'react';
import { AssignGroups } from '@/components/school/assign-groups/assign-groups';
import { CredentialNotice } from '@/components/school/credential-notice/credential-notice';
import { TeachersTable } from '@/components/school/teachers-table/teachers-table';
import { TransferNotice } from '@/components/school/transfer-notice/transfer-notice';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog/confirm-dialog';
import { EntityForm } from '@/components/ui/entity-form/entity-form';
import { QueryState } from '@/components/ui/query-state/query-state';
import { TEACHER_FIELDS } from '@/constants/forms';
import { useFlashMessage } from '@/hooks/use-flash-message';
import { useGroups } from '@/hooks/use-groups';
import { useAssignTeacherGroups, useCreateTeacher, useDeactivateTeacher, useResetTeacherPassword, useTeachers } from '@/hooks/use-teachers';

export function TeachersPanel() {
  const teachersQuery = useTeachers();
  const groupsQuery = useGroups();
  const createTeacher = useCreateTeacher();
  const deactivateTeacher = useDeactivateTeacher();
  const assignGroups = useAssignTeacherGroups();
  const { flash, success, error } = useFlashMessage();
  const [formOpen, setFormOpen] = useState(false);
  const [transfer, setTransfer] = useState(null);
  const [assigning, setAssigning] = useState(null);
  const [resetting, setResetting] = useState(null);
  const [toDeactivate, setToDeactivate] = useState(null);
  const [credential, setCredential] = useState(null);
  const resetTeacherPassword = useResetTeacherPassword();

  const teachers = teachersQuery.data ?? [];
  const groups = groupsQuery.data ?? [];

  const create = async (values) => {
    try {
      const result = await createTeacher.mutateAsync(values);
      setFormOpen(false);
      success('Docente dado de alta.');
      setCredential({ correo: values.correo, contrasena: result.contrasenaInicial });
    } catch (e) {
      error(e);
    }
  };

  const resetPassword = async (teacher) => {
    setResetting(null);
    try {
      const result = await resetTeacherPassword.mutateAsync(teacher.IdPA);
      setCredential({ correo: teacher.Correo, contrasena: result.contrasena });
    } catch (e) {
      error(e);
    }
  };

  const deactivate = async (idPA, traspasarA) => {
    try {
      const result = await deactivateTeacher.mutateAsync({ idPA, traspasarA });
      setTransfer(null);
      success(`Baja registrada${result.traspasados ? ` · ${result.traspasados} registros traspasados` : ''}.`);
    } catch (e) {
      if (e.status === 409) setTransfer({ idPA, records: e.body.registros });
      error(e);
    }
  };

  const saveGroups = async (grupos) => {
    try {
      await assignGroups.mutateAsync({ idPA: assigning.IdPA, grupos });
      setAssigning(null);
      success('Grupos asignados.');
    } catch (e) {
      error(e);
    }
  };

  return (
    <>
      <div>
        <Button onClick={() => setFormOpen(true)}>Alta de docente</Button>
      </div>
      {flash && <Alert variant={flash.variant}>{flash.text}</Alert>}
      {formOpen && (
        <EntityForm fields={TEACHER_FIELDS} submitting={createTeacher.isPending} onSubmit={create} onCancel={() => setFormOpen(false)} />
      )}
      <QueryState query={teachersQuery}>
        <TeachersTable
          teachers={teachers}
          groups={groups}
          onDeactivate={setToDeactivate}
          onAssignGroups={setAssigning}
          onResetPassword={setResetting}
        />
      </QueryState>
      {toDeactivate && (
        <ConfirmDialog
          title="Dar de baja"
          message={`¿Dar de baja a ${toDeactivate.Nombre} ${toDeactivate.Apellido1 ?? ''}? Dejará de poder entrar; sus mediciones se conservan.`}
          confirmLabel="Dar de baja"
          onConfirm={() => {
            setToDeactivate(null);
            deactivate(toDeactivate.IdPA);
          }}
          onCancel={() => setToDeactivate(null)}
        />
      )}
      {resetting && (
        <ConfirmDialog
          title="Restablecer contraseña"
          message={`Se generará una contraseña nueva para ${resetting.Nombre} ${resetting.Apellido1 ?? ''} y la actual dejará de valer.`}
          confirmLabel="Generar contraseña"
          onConfirm={() => resetPassword(resetting)}
          onCancel={() => setResetting(null)}
        />
      )}
      {credential && (
        <CredentialNotice {...credential} who="el docente" listName="la lista de docentes" onClose={() => setCredential(null)} />
      )}
      {transfer && (
        <TransferNotice
          records={transfer.records}
          candidates={teachers.filter((t) => !t.FechaBaja && t.IdPA !== transfer.idPA)}
          onTransfer={(target) => deactivate(transfer.idPA, target)}
          onCancel={() => setTransfer(null)}
        />
      )}
      {assigning && <AssignGroups teacher={assigning} groups={groups} onSave={saveGroups} onCancel={() => setAssigning(null)} />}
    </>
  );
}
