import { useId } from 'react';
import { SheetRow } from '@/components/sheet/sheet-section/sheet-section';
import { Alert } from '@/components/ui/alert/alert';
import { CheckboxField } from '@/components/ui/checkbox-field/checkbox-field';
import { protocolFor } from '@/constants/test-protocol';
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
  const inputs = [...document.querySelectorAll(INPUT_SELECTOR)];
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

function ScoreRow({ activity, value, state, absent, onChange, onCommit, onToggleAbsent }) {
  const id = useId();
  const { mide, instruccion } = protocolFor(activity);
  const warning = measurementWarning(activity, parseDecimal(value));
  return (
    <SheetRow
      label={activity.Nombre}
      htmlFor={id}
      sub={
        <>
          {mide}
          <details className="sheet-form__how">
            <summary>Cómo se hace</summary>
            <p id={`${id}-hint`}>
              {instruccion} {rangeText(activity)}
            </p>
          </details>
        </>
      }
      footer={
        <>
          <div className="sheet-form__meta">
            <span className={cx('sheet-form__state', `sheet-form__state--${state.tone}`)}>{state.label}</span>
            <CheckboxField
              label="No realizada"
              aria-label={`${activity.Nombre}: no realizada`}
              checked={absent}
              onChange={onToggleAbsent}
            />
          </div>
          {warning && <Alert variant="warning">⚠ {warning}</Alert>}
        </>
      }
    >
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
      <span className="sheet-form__unit">{activity.Unidad}</span>
    </SheetRow>
  );
}

// Bloque "Puntuaciones de las pruebas": una fila por prueba, en el orden del formulario de FitBack.
export function SheetForm({ activities, sheet, drafts, onDraftChange, onCommit }) {
  const shownValue = (activity) =>
    String(drafts[activity.IdA] ?? sheet.measurements[activity.IdA]?.lectura ?? sheet.server[activity.IdA]?.lectura ?? '');
  const bmi = bmiOf(activities, shownValue);

  return (
    <>
      {activities.map((activity) => (
        <ScoreRow
          key={activity.IdA}
          activity={activity}
          value={shownValue(activity)}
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
      <SheetRow label="IMC" sub="Se calcula solo con el peso y la talla">
        <output className="sheet-form__bmi" aria-live="polite">
          {bmi ? formatDecimal(bmi) : '—'}
        </output>
        <span className="sheet-form__unit">kg/m²</span>
      </SheetRow>
    </>
  );
}
