import { useState } from 'react';
import { CaptureFilters } from '@/components/capture/capture-filters/capture-filters';
import { CaptureSummary } from '@/components/capture/capture-summary/capture-summary';
import { CaptureTable } from '@/components/capture/capture-table/capture-table';
import { ConflictsTable } from '@/components/capture/conflicts-table/conflicts-table';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { Card } from '@/components/ui/card/card';
import { HelpText } from '@/components/ui/help-text/help-text';
import { useBootstrap } from '@/hooks/use-bootstrap';
import { useCaptureSession, useConflicts, useValidateRecord } from '@/hooks/use-capture-session';
import { todayIso } from '@/utils/format';
import { sessionDateError } from '@/utils/session-date';

const TITLE = 'Captura por grupo';
const NO_STUDENTS = [];

export default function CapturePage() {
  const bootstrap = useBootstrap();
  const boot = bootstrap.data?.data;
  const message = bootstrap.data?.message;

  const [chosenGroup, setChosenGroup] = useState('');
  const [chosenActivity, setChosenActivity] = useState('');
  const [date, setDate] = useState(todayIso());
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState('');

  const idGr = chosenGroup || String(boot?.grupos[0]?.IdGr ?? '');
  const idA = chosenActivity || String(boot?.actividades[0]?.IdA ?? '');
  const students = boot?.escolares.filter((s) => String(s.idGr) === idGr) ?? NO_STUDENTS;
  const activity = boot?.actividades.find((a) => String(a.IdA) === idA);

  const session = useCaptureSession({ students, idGr, idA, fecha: date });
  const conflicts = useConflicts();
  const validate = useValidateRecord();

  const dateError = sessionDateError(date);

  const commit = async (student) => {
    const text = drafts[student.idI];
    if (text === undefined || text === '') return;
    if (dateError) {
      setError(dateError);
      return;
    }
    const result = await session.saveValue(student, text);
    if (result.message) {
      setError(result.message);
      return;
    }
    if (result.saved) {
      setError('');
      setDrafts(({ [student.idI]: _discarded, ...rest }) => rest);
    }
  };

  if (!boot) {
    return (
      <Card title={TITLE}>
        <p role="status">{bootstrap.isLoading ? 'Cargando…' : message}</p>
        {!bootstrap.isLoading && <Button onClick={() => bootstrap.refetch()}>Descargar de nuevo</Button>}
      </Card>
    );
  }

  return (
    <>
      <Card title={TITLE}>
        <CaptureFilters
          groups={boot.grupos}
          activities={boot.actividades}
          idGr={idGr}
          idA={idA}
          date={date}
          onGroupChange={setChosenGroup}
          onActivityChange={setChosenActivity}
          onDateChange={setDate}
        />
        <HelpText>
          <span role="status">{message}</span>{' '}
          <Button size="sm" variant="secondary" onClick={() => bootstrap.refetch()} disabled={bootstrap.isFetching}>
            Descargar de nuevo
          </Button>
        </HelpText>
        {(dateError || error) && <Alert variant="error">{dateError || error}</Alert>}
        <CaptureSummary students={students} measurements={session.measurements} server={session.server} absent={session.absent} />
        <CaptureTable
          students={students}
          activity={activity}
          session={session}
          drafts={drafts}
          onDraftChange={(idI, value) => setDrafts((current) => ({ ...current, [idI]: value }))}
          onCommit={commit}
          onToggleAbsent={session.toggleAbsent}
        />
      </Card>
      {conflicts.data?.length > 0 && (
        <ConflictsTable conflicts={conflicts.data} onValidate={validate.mutate} disabled={validate.isPending} />
      )}
    </>
  );
}
