import { useMemo, useState } from 'react';
import { GroupSelect } from '@/components/report/group-select/group-select';
import { SheetForm } from '@/components/sheet/sheet-form/sheet-form';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { Card } from '@/components/ui/card/card';
import { HelpText } from '@/components/ui/help-text/help-text';
import { SelectField } from '@/components/ui/select-field/select-field';
import { TextField } from '@/components/ui/text-field/text-field';
import { Toolbar } from '@/components/ui/toolbar/toolbar';
import { inProtocolOrder, SAFETY_NOTE } from '@/constants/test-protocol';
import { useBootstrap } from '@/hooks/use-bootstrap';
import { useStudentSheet } from '@/hooks/use-capture-session';
import { plural, todayIso } from '@/utils/format';
import { sessionDateError } from '@/utils/session-date';

const TITLE = 'Ficha individual';
const NOTHING = [];

// Ficha individual: se elige curso y escolar y se rellenan todas sus pruebas de una vez.
// Guarda igual que la captura por grupo: primero en el dispositivo (cifrado) y sincroniza al haber red.
export default function SheetPage() {
  const bootstrap = useBootstrap();
  const boot = bootstrap.data?.data;

  const [chosenGroup, setChosenGroup] = useState('');
  const [chosenStudent, setChosenStudent] = useState('');
  const [date, setDate] = useState(todayIso());
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const idGr = chosenGroup || String(boot?.grupos[0]?.IdGr ?? '');
  const students = useMemo(() => boot?.escolares.filter((s) => String(s.idGr) === idGr) ?? NOTHING, [boot, idGr]);
  const activities = useMemo(() => inProtocolOrder(boot?.actividades ?? NOTHING), [boot]);
  const position = Math.max(
    0,
    students.findIndex((s) => String(s.idI) === chosenStudent),
  );
  const student = students[position];
  const idI = student?.idI;

  const sheet = useStudentSheet({ idI, idGr, activities, fecha: date });
  const dateError = sessionDateError(date);

  // Los borradores van por escolar y prueba: así un guardado tardío no borra lo tecleado en otra ficha.
  const draftKey = (idA) => `${idI}:${idA}`;
  const studentDrafts = Object.fromEntries(
    activities.filter((a) => drafts[draftKey(a.IdA)] !== undefined).map((a) => [a.IdA, drafts[draftKey(a.IdA)]]),
  );

  const commit = async (activity) => {
    const key = draftKey(activity.IdA);
    const text = drafts[key];
    if (text === undefined || text === '') return true;
    if (dateError) {
      setError(dateError);
      return false;
    }
    const result = await sheet.saveValue(activity, text);
    if (result.message) {
      setError(`${activity.Nombre}: ${result.message}`);
      return false;
    }
    setError('');
    setDrafts(({ [key]: _discarded, ...rest }) => rest);
    return true;
  };

  const saveAll = async () => {
    setNotice('');
    let ok = true;
    for (const activity of activities) ok = (await commit(activity)) && ok;
    if (ok) setNotice(`Ficha de ${student.nombre} guardada.`);
  };

  const goTo = (index) => {
    setNotice('');
    setError('');
    setChosenStudent(String(students[index].idI));
  };

  if (!boot) {
    return (
      <Card title={TITLE}>
        <p role="status">{bootstrap.isLoading ? 'Cargando…' : bootstrap.data?.message}</p>
        {!bootstrap.isLoading && <Button onClick={() => bootstrap.refetch()}>Descargar de nuevo</Button>}
      </Card>
    );
  }

  const done = activities.filter((a) => sheet.measurements[a.IdA] || sheet.server[a.IdA]).length;

  return (
    <Card title={TITLE} description="Elige el curso y el escolar y rellena los resultados de cada prueba.">
      <Toolbar>
        <GroupSelect
          groups={boot.grupos}
          label="Curso"
          value={idGr}
          onChange={(value) => {
            setChosenGroup(value);
            setChosenStudent('');
            setNotice('');
          }}
        />
        <SelectField
          label="Escolar"
          value={student ? String(student.idI) : ''}
          onChange={(event) => goTo(students.findIndex((s) => String(s.idI) === event.target.value))}
        >
          {students.map((s) => (
            <option key={s.idI} value={s.idI}>
              {s.nombre}
            </option>
          ))}
        </SelectField>
        <TextField label="Fecha de la sesión" type="date" value={date} max={todayIso()} onChange={(event) => setDate(event.target.value)} />
      </Toolbar>

      {!student ? (
        <p>Este curso no tiene escolares.</p>
      ) : (
        <>
          <Toolbar>
            <Button variant="secondary" size="sm" disabled={position === 0} onClick={() => goTo(position - 1)}>
              ← Anterior
            </Button>
            <p role="status">
              Escolar {position + 1} de {students.length} · <strong>{done}</strong> de {activities.length}{' '}
              {plural(activities.length, 'prueba registrada', 'pruebas registradas')}
            </p>
            <Button variant="secondary" size="sm" disabled={position === students.length - 1} onClick={() => goTo(position + 1)}>
              Siguiente →
            </Button>
          </Toolbar>
          <HelpText>{SAFETY_NOTE}</HelpText>
          {(dateError || error) && <Alert variant="error">{dateError || error}</Alert>}
          {notice && <Alert variant="success">{notice}</Alert>}
          <SheetForm
            activities={activities}
            sheet={sheet}
            drafts={studentDrafts}
            onDraftChange={(idA, text) => {
              setNotice('');
              setDrafts((current) => ({ ...current, [draftKey(idA)]: text }));
            }}
            onCommit={commit}
            onSubmit={saveAll}
          />
        </>
      )}
    </Card>
  );
}
