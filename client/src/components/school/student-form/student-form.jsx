import { GroupSelect } from '@/components/report/group-select/group-select';
import { DuplicateNotice } from '@/components/school/duplicate-notice/duplicate-notice';
import { Button } from '@/components/ui/button/button';
import { SelectField } from '@/components/ui/select-field/select-field';
import { TextField } from '@/components/ui/text-field/text-field';
import { EMPTY_STUDENT } from '@/constants/forms';
import { useForm } from '@/hooks/use-form';
import { isBlank, isIsoDate, rules } from '@/utils/validators';
import '@/components/ui/entity-form/entity-form.scss';

// El estudio es de 6 a 16 años; se deja margen para repetidores y adelantados.
const MIN_AGE = 5;
const MAX_AGE = 18;

const ageOn = (birth, today = new Date()) => {
  const b = new Date(`${birth}T00:00:00`);
  let age = today.getFullYear() - b.getFullYear();
  if (today.getMonth() < b.getMonth() || (today.getMonth() === b.getMonth() && today.getDate() < b.getDate())) age -= 1;
  return age;
};

const SCHEMA = {
  nif: [rules.nif()],
  nombre: [rules.required('El nombre es obligatorio'), rules.maxLength(120)],
  apellido1: [rules.required('El primer apellido es obligatorio'), rules.maxLength(120)],
  apellido2: [rules.maxLength(120)],
  fechaNac: [
    rules.required('La fecha de nacimiento es obligatoria'),
    rules.date(),
    (value) => {
      if (isBlank(value) || !isIsoDate(value)) return '';
      const age = ageOn(value);
      if (age < 0) return 'La fecha no puede ser futura';
      return age < MIN_AGE || age > MAX_AGE ? `La edad debe estar entre ${MIN_AGE} y ${MAX_AGE} años (tiene ${age})` : '';
    },
  ],
  idGr: [rules.required('Elige el grupo')],
};

// errors: mapa campo -> mensaje de validación del servidor; duplicate: respuesta 409 con el posible duplicado.
export function StudentForm({ groups, defaultGroup, errors: serverErrors = {}, duplicate, submitting, onSubmit, onCancel }) {
  const form = useForm({ ...EMPTY_STUDENT, idGr: defaultGroup ?? '' }, SCHEMA);
  const field = (name) => {
    const props = form.field(name);
    return { ...props, error: props.error ?? serverErrors[name] };
  };
  const clean = () => ({
    ...form.values,
    nif: form.values.nif.trim().toUpperCase(),
    nombre: form.values.nombre.trim(),
    apellido1: form.values.apellido1.trim(),
    apellido2: form.values.apellido2.trim(),
  });

  return (
    <form
      className="entity-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (form.check()) onSubmit(clean());
      }}
    >
      <h2>Alta de escolar</h2>
      {duplicate && <DuplicateNotice duplicate={duplicate} onResolve={(choice) => onSubmit(clean(), choice)} />}
      <div className="entity-form__grid">
        <TextField label="NIF/NIE (opcional)" autoCapitalize="characters" {...field('nif')} />
        <TextField label="Nombre *" {...field('nombre')} />
        <TextField label="Primer apellido *" {...field('apellido1')} />
        <TextField label="Segundo apellido" {...field('apellido2')} />
        <TextField label="Fecha de nacimiento *" type="date" {...field('fechaNac')} />
        <SelectField label="Género" {...field('sexo')}>
          <option value="F">Femenino</option>
          <option value="M">Masculino</option>
        </SelectField>
        <GroupSelect groups={groups} value={form.values.idGr} onChange={(idGr) => form.setValue('idGr', idGr)} />
      </div>
      {(form.errors.idGr || serverErrors.idGr) && (
        <span role="alert" className="form-field__error">
          {form.errors.idGr || serverErrors.idGr}
        </span>
      )}
      <p className="entity-form__hint">* Campo obligatorio</p>
      <div className="entity-form__actions">
        <Button type="submit" disabled={submitting}>
          Guardar
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  );
}
