import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/auth-layout/auth-layout';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { TextField } from '@/components/ui/text-field/text-field';
import { HOME_BY_PROFILE, PUBLIC_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/use-auth';
import { useForm } from '@/hooks/use-form';
import { registerFamily } from '@/services/auth';
import { rules } from '@/utils/validators';

const SCHEMA = {
  codigo: [
    rules.required('El código de familia es obligatorio'),
    rules.pattern(/^[A-Za-z0-9]{4,32}$/, 'El código solo tiene letras y números (mínimo 4)'),
  ],
  nombre: [rules.required('El nombre es obligatorio'), rules.minLength(2), rules.maxLength(120)],
  correo: [rules.required('El correo es obligatorio'), rules.email()],
  contrasena: [rules.required('La contraseña es obligatoria'), rules.password()],
  repetida: [rules.required('Repite la contraseña'), rules.sameAs('contrasena')],
};

// Alta de familias con el código que entrega el centro.
export default function RegisterPage() {
  const navigate = useNavigate();
  const { startSession } = useAuth();
  const form = useForm({ codigo: '', nombre: '', correo: '', contrasena: '', repetida: '' }, SCHEMA);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.check()) return;
    setError('');
    setSubmitting(true);
    const { codigo, nombre, correo, contrasena } = form.values;
    try {
      const session = await registerFamily({ codigo: codigo.trim(), nombre: nombre.trim(), correo: correo.trim(), contrasena });
      const user = startSession(session);
      navigate(HOME_BY_PROFILE[user.perfil]);
    } catch (e) {
      if (!form.setServerErrors(e)) setError(e.message);
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Crear cuenta de familia">
      <p>
        Necesitas el <strong>código de familia</strong> que te ha dado el centro. Con él verás el informe de condición física de tu hijo o
        hija.
      </p>
      {error && <Alert variant="error">{error}</Alert>}
      <form className="login__form" onSubmit={handleSubmit} noValidate>
        <TextField label="Código de familia" autoComplete="off" autoCapitalize="characters" {...form.field('codigo')} />
        <TextField label="Nombre (p. ej. Familia García)" autoComplete="name" {...form.field('nombre')} />
        <TextField label="Correo electrónico" type="email" autoComplete="email" inputMode="email" {...form.field('correo')} />
        <TextField label="Contraseña" type="password" autoComplete="new-password" {...form.field('contrasena')} />
        <TextField label="Repite la contraseña" type="password" autoComplete="new-password" {...form.field('repetida')} />
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Creando cuenta…' : 'Crear cuenta'}
        </Button>
      </form>
      <div className="login__links">
        <Link to={PUBLIC_ROUTES.LOGIN}>¿Ya tienes cuenta? Entra</Link>
      </div>
    </AuthLayout>
  );
}
