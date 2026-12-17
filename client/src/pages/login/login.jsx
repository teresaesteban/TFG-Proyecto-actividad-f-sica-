import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '@/components/layout/auth-layout/auth-layout';
import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { TextField } from '@/components/ui/text-field/text-field';
import { LOGIN_PROFILE_LABELS } from '@/constants/profiles';
import { HOME_BY_PROFILE, PUBLIC_ROUTES } from '@/constants/routes';
import { useAuth } from '@/hooks/use-auth';
import { useDemoUsers } from '@/hooks/use-demo-users';
import { useForm } from '@/hooks/use-form';
import { rules } from '@/utils/validators';

const LOGIN_SCHEMA = {
  correo: [rules.required('Escribe tu correo'), rules.email()],
  contrasena: [rules.required('Escribe tu contraseña')],
};

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const demo = useDemoUsers();
  const form = useForm({ correo: '', contrasena: '' }, LOGIN_SCHEMA);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const enter = async (email, password) => {
    setError('');
    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      navigate(HOME_BY_PROFILE[user.perfil]);
    } catch (e) {
      setError(e.message);
      setSubmitting(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (form.check()) enter(form.values.correo, form.values.contrasena);
  };

  const pickDemoUser = (email) => {
    form.setValues({ correo: email, contrasena: demo.data.contrasena });
    enter(email, demo.data.contrasena);
  };

  return (
    <AuthLayout title="Acceso">
      {error && <Alert variant="error">{error}</Alert>}
      <form className="login__form" onSubmit={handleSubmit} noValidate>
        <TextField label="Correo electrónico" type="email" autoComplete="username" inputMode="email" required {...form.field('correo')} />
        <TextField label="Contraseña" type="password" autoComplete="current-password" required {...form.field('contrasena')} />
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
      <div className="login__links">
        <Link to={PUBLIC_ROUTES.FORGOT}>¿Has olvidado tu contraseña?</Link>
        <Link to={PUBLIC_ROUTES.REGISTER}>¿Eres familia y tienes un código del centro? Crea tu cuenta</Link>
      </div>

      {demo.data?.usuarios?.length > 0 && (
        <div className="login__demo">
          <h3>Perfiles de demostración</h3>
          <Alert variant="info">
            Modo demostración: todos los datos son sintéticos. Contraseña común: <code>{demo.data.contrasena}</code>
            {demo.data.codigoFamilia && (
              <>
                <br />
                Para probar «Crear cuenta» de familia usa el código <code>{demo.data.codigoFamilia}</code> (o genera otro como Dirección).
              </>
            )}
          </Alert>
          <ul className="login__profiles" aria-label="Perfiles de demostración">
            {demo.data.usuarios.map((user) => (
              <li key={user.Correo}>
                <button type="button" className="login__profile" disabled={submitting} onClick={() => pickDemoUser(user.Correo)}>
                  <span className="login__avatar" aria-hidden="true">
                    {user.Nombre.charAt(0)}
                  </span>
                  <span className="login__who">
                    <strong>{LOGIN_PROFILE_LABELS[user.Perfil]}</strong>
                    <span>{user.Nombre}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </AuthLayout>
  );
}
