import { useId } from 'react';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { CheckboxField } from '@/components/ui/checkbox-field/checkbox-field';
import { instructionFor } from '@/constants/test-protocol';
import { cx } from '@/utils/class-names';
import { formatDecimal, parseDecimal } from '@/utils/format';
import { measurementState } from '@/utils/measurement-state';
import { measurementWarning } from '@/utils/measurement-warning';
import './sheet-form.scss';

const INPUT_SELECTOR = '[data-sheet-input]';

// Enter confirma el valor y pasa a la siguiente prueba, como en la captura por grupo.
const focusNextOnEnter = (event) => {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  const inputs = [...event.currentTarget.closest('form').querySelectorAll(INPUT_SELECTOR)];
  inputs[inputs.indexOf(event.currentTarget) + 1]?.focus();
  event.currentTarget.blur();
};

const rangeText = (activity) =>
  activity.ValorMin != null && activity.ValorMax != null
    ? `Rango válido: ${formatDecimal(activity.ValorMin)} a ${formatDecimal(activity.ValorMax)} ${activity.Unidad ?? ''}.`
    : '';

/** IMC calculado al momento con peso (kg) y talla (cm); el servidor lo guarda al sincronizar. */
function bmiOf(activities, shownValue) {
  const weight = activities.find((a) => a.Clave === 'peso');
  const height = activities.find((a) => a.Clave === 'talla');
  if (!weight || !height) return null;
  const kg = parseDecimal(shownValue(weight));
  const metres = parseDecimal(shownValue(height)) / 100;
  if (!(kg > 0) || !(metres > 0)) return null;
  return kg / (metres * metres);
}

function SheetItem({ activity, value, state, absent, onChange, onCommit, onToggleAbsent }) {
  const id = useId();
  const instruction = instructionFor(activity);
  const warning = measurementWarning(activity, parseDecimal(value));
  return (
    <li className="sheet-form__item">
      <div className="sheet-form__head">
        <label htmlFor={id} className="sheet-form__label">
          {activity.Nombre} <span className="sheet-form__unit">({activity.Unidad})</span>
        </label>
        <span className={cx('sheet-form__state', `sheet-form__state--${state.tone}`)}>{state.label}</span>
      </div>
      <p id={`${id}-hint`} className="sheet-form__hint">
        {instruction} {rangeText(activity)}
      </p>
      <div className="sheet-form__controls">
        <input
          id={id}
          data-sheet-input
          className="sheet-form__input"
          inputMode="decimal"
          autoComplete="off"
          aria-describedby={`${id}-hint`}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onCommit}
          onKeyDown={focusNextOnEnter}
        />
        <CheckboxField label="No realizada" aria-label={`${activity.Nombre}: no realizada`} checked={absent} onChange={onToggleAbsent} />
      </div>
      {warning && <Alert variant="warning">⚠ {warning}</Alert>}
    </li>
  );
}

// Formulario de la ficha individual: una fila por prueba, en el orden del protocolo.
export function SheetForm({ activities, sheet, drafts, onDraftChange, onCommit, onSubmit }) {
  const shownValue = (activity) =>
    drafts[activity.IdA] ?? sheet.measurements[activity.IdA]?.lectura ?? sheet.server[activity.IdA]?.lectura ?? '';
  const bmi = bmiOf(activities, (activity) => String(shownValue(activity)));

  return (
    <form
      className="sheet-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <ol className="sheet-form__list">
        {activities.map((activity) => (
          <SheetItem
            key={activity.IdA}
            activity={activity}
            value={String(shownValue(activity))}
            state={measurementState({
              local: sheet.measurements[activity.IdA],
              server: sheet.server[activity.IdA],
              absent: sheet.absent[activity.IdA],
            })}
            absent={!!sheet.absent[activity.IdA]}
            onChange={(text) => onDraftChange(activity.IdA, text)}
            onCommit={() => onCommit(activity)}
            onToggleAbsent={() => sheet.toggleAbsent(activity)}
          />
        ))}
      </ol>
      <p className="sheet-form__bmi" aria-live="polite">
        IMC: <strong>{bmi ? `${formatDecimal(bmi)} kg/m²` : '—'}</strong>{' '}
        <span className="sheet-form__unit">(se calcula solo con el peso y la talla)</span>
      </p>
      {onSubmit && (
        <Button type="submit" className="sheet-form__submit">
          Guardar ficha
        </Button>
      )}
    </form>
  );
}
