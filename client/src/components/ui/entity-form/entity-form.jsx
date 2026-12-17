import { Button } from '@/components/ui/button/button';
import { SelectField } from '@/components/ui/select-field/select-field';
import { TextField } from '@/components/ui/text-field/text-field';
import { useForm } from '@/hooks/use-form';
import { rules as R } from '@/utils/validators';
import './entity-form.scss';

const initialValuesOf = (fields, initial) =>
  Object.fromEntries(fields.map((f) => [f.name, initial?.[f.name] ?? (f.options ? f.options[0]?.value : '') ?? '']));

/** Reglas de cada campo: obligatorio, las implícitas por tipo (email, date, number) y las propias (`rules`). */
function schemaOf(fields) {
  return Object.fromEntries(
    fields.map((f) => {
      const list = [];
      if (f.required) list.push(R.required());
      if (f.type === 'email') list.push(R.email());
      if (f.type === 'date') list.push(R.date());
      if (f.type === 'number') list.push(R.number());
      return [f.name, [...list, ...(f.rules ?? [])]];
    }),
  );
}

// Recorta los espacios de los textos antes de enviarlos.
const trimmed = (values) => Object.fromEntries(Object.entries(values).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));

export function EntityForm({ title, fields, onSubmit, onCancel, submitting, initialValues }) {
  const form = useForm(initialValuesOf(fields, initialValues), schemaOf(fields));

  const handleSubmit = (event) => {
    event.preventDefault();
    if (form.check()) onSubmit(trimmed(form.values));
  };

  return (
    <form className="entity-form" onSubmit={handleSubmit} noValidate>
      {title && <h2>{title}</h2>}
      <div className="entity-form__grid">
        {fields.map((field) =>
          field.type === 'select' ? (
            <SelectField key={field.name} label={field.label} {...form.field(field.name)}>
              {field.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectField>
          ) : (
            <TextField
              key={field.name}
              label={field.required ? `${field.label} *` : field.label}
              type={field.type === 'number' ? 'text' : field.type}
              inputMode={field.type === 'number' ? 'decimal' : undefined}
              placeholder={field.placeholder}
              {...form.field(field.name)}
            />
          ),
        )}
      </div>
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
