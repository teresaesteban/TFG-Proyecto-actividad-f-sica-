import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/auth-layout/auth-layout';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { TextField } from '@/components/ui/text-field/text-field';
import { PUBLIC_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/use-auth';
import { useForm } from '@/hooks/use-form';
import { resetPassword } from '@/services/auth';
import { rules } from '@/utils/validators';

const SCHEMA = {
  nueva: [rules.required('Escribe la contraseña nueva'), rules.password()],
  repetida: [rules.required('Repite la contraseña nueva'), rules.sameAs('nueva')],
};

// Destino del enlace del correo de recuperación: /restablecer?token=...
export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { user, logout } = useAuth();
  const form = useForm({ nueva: '', repetida: '' }, SCHEMA);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.check()) return;
    setError('');
    setSubmitting(true);
    try {
      await resetPassword(token, form.values.nueva);
      // Si había una sesión abierta en este navegador, se cierra: se entra de nuevo con la contraseña nueva.
      if (user) logout();
      setDone(true);
    } catch (e) {
      if (!form.setServerErrors(e) || e.body?.errores?.token) setError(e.body?.errores?.token ?? e.message);
    } finally {
      setSubmitting(false);
    }
  };

  let content;
  if (!token) {
    content = <Alert variant="error">Falta el enlace de recuperación. Ábrelo desde el correo que te hemos enviado.</Alert>;
  } else if (done) {
    content = <Alert variant="success">Contraseña cambiada. Ya puedes entrar con la nueva.</Alert>;
  } else {
    content = (
      <form className="login__form" onSubmit={handleSubmit} noValidate>
        {error && <Alert variant="error">{error}</Alert>}
        <TextField label="Contraseña nueva" type="password" autoComplete="new-password" {...form.field('nueva')} />
        <TextField label="Repite la contraseña nueva" type="password" autoComplete="new-password" {...form.field('repetida')} />
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
      </form>
    );
  }

  return (
    <AuthLayout title="Elige una contraseña nueva">
      {content}
      <div className="login__links">
        {(error || !token) && <Link to={PUBLIC_ROUTES.FORGOT}>Pedir un enlace nuevo</Link>}
        <Link to={PUBLIC_ROUTES.LOGIN}>{done ? 'Ir al acceso →' : '← Volver al acceso'}</Link>
      </div>
    </AuthLayout>
  );
}
