import { useState } from 'react';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { Modal } from '@/components/ui/modal/modal';
import { TextField } from '@/components/ui/text-field/text-field';
import { useForm } from '@/hooks/use-form';
import { changePassword } from '@/services/auth';
import { rules } from '@/utils/validators';
import './change-password.scss';

const SCHEMA = {
  actual: [rules.required('Escribe tu contraseña actual')],
  nueva: [
    rules.required('Escribe la contraseña nueva'),
    rules.password(),
    (value, values) => (value && value === values.actual ? 'La nueva debe ser distinta de la actual' : ''),
  ],
  repetida: [rules.required('Repite la contraseña nueva'), rules.sameAs('nueva')],
};

export function ChangePassword({ onClose }) {
  const form = useForm({ actual: '', nueva: '', repetida: '' }, SCHEMA);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.check()) return;
    setError('');
    setSubmitting(true);
    try {
      await changePassword(form.values.actual, form.values.nueva);
      setDone(true);
    } catch (e) {
      if (!form.setServerErrors(e)) setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal title="Cambiar contraseña" onClose={onClose}>
      {done ? (
        <>
          <Alert variant="success">Contraseña cambiada. Úsala la próxima vez que entres.</Alert>
          <div className="change-password__actions">
            <Button onClick={onClose}>Cerrar</Button>
          </div>
        </>
      ) : (
        <form className="change-password" onSubmit={handleSubmit} noValidate>
          {error && <Alert variant="error">{error}</Alert>}
          <TextField label="Contraseña actual" type="password" autoComplete="current-password" {...form.field('actual')} />
          <TextField label="Contraseña nueva" type="password" autoComplete="new-password" {...form.field('nueva')} />
          <TextField label="Repite la contraseña nueva" type="password" autoComplete="new-password" {...form.field('repetida')} />
          <div className="change-password__actions">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Guardando…' : 'Guardar'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
