import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/auth-layout/auth-layout';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { TextField } from '@/components/ui/text-field/text-field';
import { PUBLIC_ROUTES } from '@/constants/routes';
import { useForm } from '@/hooks/use-form';
import { forgotPassword } from '@/services/auth';
import { rules } from '@/utils/validators';

const SCHEMA = { correo: [rules.required('Escribe el correo de tu cuenta'), rules.email()] };

export default function ForgotPasswordPage() {
  const form = useForm({ correo: '' }, SCHEMA);
  const [sent, setSent] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.check()) return;
    setError('');
    setSubmitting(true);
    try {
      const { mensaje } = await forgotPassword(form.values.correo.trim());
      setSent(mensaje);
    } catch (e) {
      if (!form.setServerErrors(e)) setError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Recuperar la contraseña">
      {sent ? (
        <>
          <Alert variant="success">{sent}</Alert>
          <p className="login__help">
            Revisa también la carpeta de correo no deseado. El enlace caduca en 1 hora. Si no llega en unos minutos, comprueba que has
            escrito el mismo correo con el que entras en ARAFIT.
          </p>
        </>
      ) : (
        <form className="login__form" onSubmit={handleSubmit} noValidate>
          <p>Escribe el correo con el que entras en ARAFIT y te enviaremos un enlace para elegir una contraseña nueva.</p>
          {error && <Alert variant="error">{error}</Alert>}
          <TextField label="Correo electrónico" type="email" autoComplete="username" inputMode="email" {...form.field('correo')} />
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Enviando…' : 'Enviar enlace'}
          </Button>
        </form>
      )}
      <div className="login__links">
        <Link to={PUBLIC_ROUTES.LOGIN}>← Volver al acceso</Link>
      </div>
    </AuthLayout>
  );
}
