import { useId, useMemo, useState } from 'react';
import { StudentReportView } from '@/components/report/student-report-view/student-report-view';
import { SheetForm } from '@/components/sheet/sheet-form/sheet-form';
import { SheetRow, SheetSection } from '@/components/sheet/sheet-section/sheet-section';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { Card } from '@/components/ui/card/card';
import { HelpText } from '@/components/ui/help-text/help-text';
import { QueryState } from '@/components/ui/query-state/query-state';
import { inProtocolOrder, SAFETY_NOTE } from '@/constants/test-protocol';
import { useBootstrap } from '@/hooks/use-bootstrap';
import { useStudentSheet } from '@/hooks/use-capture-session';
import { useOnline } from '@/hooks/use-online';
import { useStudentReport, useStudentReportPdf, useStudents } from '@/hooks/use-students';
import { groupLabel, plural, todayIso } from '@/utils/format';
import { sessionDateError } from '@/utils/session-date';
import './ficha.scss';

const TITLE = 'Ficha individual';
const NOTHING = [];
const GENDERS = [
  ['F', 'Femenino'],
  ['M', 'Masculino'],
];

/** 2014-03-09 → 09.03.2014, como en la ficha de FitBack. */
const showDate = (iso) => (iso ? iso.split('-').reverse().join('.') : '—');

// Ficha individual con la estructura del formulario de FitBack: 1) información personal,
// 2) puntuaciones de las pruebas y 3) el informe del escolar al guardar. Guarda igual que la
// captura por grupo: primero en el dispositivo (cifrado) y sincroniza en cuanto hay conexión.
export default function SheetPage() {
  const ids = { group: useId(), student: useId(), date: useId() };
  const online = useOnline();
  const bootstrap = useBootstrap();
  const boot = bootstrap.data?.data;

  const [chosenGroup, setChosenGroup] = useState('');
  const [chosenStudent, setChosenStudent] = useState('');
  const [date, setDate] = useState(todayIso());
  const [drafts, setDrafts] = useState({});
  const [error, setError] = useState('');
  const [reportFor, setReportFor] = useState(null);

  const idGr = chosenGroup || String(boot?.grupos[0]?.IdGr ?? '');
  const students = useMemo(() => boot?.escolares.filter((s) => String(s.idGr) === idGr) ?? NOTHING, [boot, idGr]);
  const activities = useMemo(() => inProtocolOrder(boot?.actividades ?? NOTHING), [boot]);
  const position = Math.max(
    0,
    students.findIndex((s) => String(s.idI) === chosenStudent),
  );
  const student = students[position];
  const idI = student?.idI;

  // Fecha de nacimiento y sexo: los da de alta Dirección; con conexión se consultan aquí.
  const details = useStudents(online ? idGr : '');
  const person = details.data?.find((s) => s.idI === idI);

  const sheet = useStudentSheet({ idI, idGr, activities, fecha: date });
  const dateError = sessionDateError(date);
  const showReport = reportFor === `${idI}|${date}`;
  const report = useStudentReport(showReport ? idI : null, date);
  const pdf = useStudentReportPdf();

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

  const saveAndShowReport = async (event) => {
    event.preventDefault();
    let ok = !dateError;
    if (dateError) setError(dateError);
    for (const activity of activities) ok = (await commit(activity)) && ok;
    if (ok) setReportFor(`${idI}|${date}`);
  };

  const changeStudent = (value) => {
    setError('');
    setChosenStudent(value);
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
    <>
      <Card
        title={TITLE}
        description="Como el formulario de FitBack: elige al escolar, escribe los resultados de sus pruebas y pulsa «Guardar y ver informe»."
      >
        <form className="ficha" noValidate onSubmit={saveAndShowReport}>
          <SheetSection number={1} title="Información personal">
            <SheetRow label="Curso" htmlFor={ids.group}>
              <select
                id={ids.group}
                value={idGr}
                onChange={(event) => {
                  setChosenGroup(event.target.value);
                  changeStudent('');
                }}
              >
                {boot.grupos.map((group) => (
                  <option key={group.IdGr} value={group.IdGr}>
                    {groupLabel(group)}
                  </option>
                ))}
              </select>
            </SheetRow>
            <SheetRow label="Nombre Apellido / ID" htmlFor={ids.student}>
              <select id={ids.student} value={student ? String(idI) : ''} onChange={(event) => changeStudent(event.target.value)}>
                {students.map((s) => (
                  <option key={s.idI} value={s.idI}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            </SheetRow>
            <SheetRow label="Fecha de nacimiento">
              <span className="ficha__value">{person ? showDate(person.fechaNac) : online ? '…' : 'Sin conexión'}</span>
            </SheetRow>
            <SheetRow label="Género">
              {/* Solo se consulta: se marca el que consta, sin poder cambiarlo aquí. */}
              <fieldset className="ficha__genders">
                <legend className="ficha__legend">Género (lo registra Dirección)</legend>
                {GENDERS.map(([value, label]) => (
                  <label key={value} className="ficha__gender">
                    <input type="radio" name="genero" value={value} checked={person?.sexo === value} onChange={() => {}} /> {label}
                  </label>
                ))}
              </fieldset>
            </SheetRow>
            <SheetRow label="Fecha de la prueba" htmlFor={ids.date}>
              <input
                id={ids.date}
                type="date"
                value={date}
                max={todayIso()}
                aria-invalid={!!dateError}
                onChange={(event) => setDate(event.target.value)}
              />
            </SheetRow>
          </SheetSection>
          <HelpText>Los datos personales los da de alta Dirección en «Escolares»; aquí solo se consultan.</HelpText>

          {!student ? (
            <p>Este curso no tiene escolares.</p>
          ) : (
            <>
              <div className="ficha__nav">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={position === 0}
                  onClick={() => changeStudent(String(students[position - 1].idI))}
                >
                  ← Anterior
                </Button>
                <p role="status">
                  Escolar {position + 1} de {students.length} · <strong>{done}</strong> de {activities.length}{' '}
                  {plural(activities.length, 'prueba registrada', 'pruebas registradas')}
                </p>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={position === students.length - 1}
                  onClick={() => changeStudent(String(students[position + 1].idI))}
                >
                  Siguiente →
                </Button>
              </div>

              <SheetSection number={2} title="Puntuaciones de las pruebas">
                <SheetForm
                  activities={activities}
                  sheet={sheet}
                  drafts={studentDrafts}
                  onDraftChange={(idA, text) => setDrafts((current) => ({ ...current, [draftKey(idA)]: text }))}
                  onCommit={commit}
                />
              </SheetSection>
              <HelpText>{SAFETY_NOTE}</HelpText>

              {(dateError || error) && <Alert variant="error">{dateError || error}</Alert>}
              <Button type="submit" className="ficha__submit">
                Guardar y ver informe
              </Button>
            </>
          )}
        </form>
      </Card>

      {showReport && (
        <section className="ficha__report" aria-labelledby="ficha-informe">
          <h2 id="ficha-informe" className="ficha__report-title">
            3. Informe
          </h2>
          {!online ? (
            <Alert variant="info">Ficha guardada en el dispositivo. El informe se verá al recuperar la conexión.</Alert>
          ) : (
            <>
              <Alert variant="success">Ficha de {student.nombre} guardada.</Alert>
              <QueryState query={report}>{report.data && <StudentReportView report={report.data} />}</QueryState>
              <div>
                <Button variant="secondary" onClick={() => pdf.mutate({ idI, fecha: date })} disabled={pdf.isPending}>
                  Descargar PDF
                </Button>
              </div>
              {pdf.isError && <Alert variant="error">{pdf.error.message}</Alert>}
            </>
          )}
        </section>
      )}
    </>
  );
}
