import { Alert } from '@/components/ui/alert/alert';
import { CheckboxField } from '@/components/ui/checkbox-field/checkbox-field';
import { DataTable } from '@/components/ui/data-table/data-table';
import { cx } from '@/utils/class-names';
import { parseDecimal } from '@/utils/format';
import { measurementState } from '@/utils/measurement-state';
import { measurementWarning } from '@/utils/measurement-warning';
import './capture-table.scss';

const INPUT_SELECTOR = '[data-capture-input]';

const stateOf = (student, { measurements, server, absent }) =>
  measurementState({ local: measurements[student.idI], server: server[student.idI], absent: absent[student.idI] });

// Enter confirma el valor y salta al siguiente escolar, pensado para teclear en pista.
const focusNextOnEnter = (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  const inputs = [...event.currentTarget.closest('table').querySelectorAll(INPUT_SELECTOR)];
  inputs[inputs.indexOf(event.currentTarget) + 1]?.focus();
  event.currentTarget.blur();
};

export function CaptureTable({ students, activity, session, drafts, onDraftChange, onCommit, onToggleAbsent }) {
  const displayValue = (student) =>
    drafts[student.idI] ?? session.measurements[student.idI]?.lectura ?? session.server[student.idI]?.lectura ?? '';

  const columns = [
    { key: 'nombre', header: 'Escolar', rowHeader: true },
    {
      key: 'valor',
      header: `Valor (${activity?.Unidad ?? ''})`,
      render: (student) => {
        const value = displayValue(student);
        const warning = activity && measurementWarning(activity, parseDecimal(value));
        return (
          <div className="capture-table__cell">
            <input
              data-capture-input
              className="capture-table__input"
              inputMode="decimal"
              aria-label={`Valor de ${student.nombre}`}
              value={value}
              onChange={(event) => onDraftChange(student.idI, event.target.value)}
              onBlur={() => onCommit(student)}
              onKeyDown={focusNextOnEnter}
            />
            {warning && <Alert variant="warning">⚠ {warning}</Alert>}
          </div>
        );
      },
    },
    {
      key: 'estado',
      header: 'Estado',
      render: (student) => {
        const { tone, label } = stateOf(student, session);
        return <span className={cx('capture-table__state', `capture-table__state--${tone}`)}>{label}</span>;
      },
    },
    {
      key: 'ausente',
      header: 'Ausente',
      render: (student) => (
        <CheckboxField
          label=""
          aria-label={`${student.nombre} ausente`}
          checked={!!session.absent[student.idI]}
          onChange={() => onToggleAbsent(student)}
        />
      ),
    },
  ];

  return (
    <DataTable
      caption="Captura de mediciones por escolar"
      columns={columns}
      rows={students}
      getRowKey={(s) => s.idI}
      emptyMessage="Este grupo no tiene escolares."
    />
  );
}
