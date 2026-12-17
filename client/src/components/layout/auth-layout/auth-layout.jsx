import { Brand } from '@/components/layout/brand/brand';
import '@/pages/login/login.scss';

// Estructura común de las pantallas sin sesión (acceso, registro, recuperar contraseña).
export function AuthLayout({ title, children }) {
  return (
    <main className="login">
      <section className="login__hero">
        <Brand />
        <p className="login__title" aria-hidden="true">
          Mide. Compara. <em>Mejora.</em>
        </p>
        <p className="login__lead">
          Condición física y estado ponderal del alumnado aragonés: capta datos sin conexión, sincroniza y obtén informes con percentiles de
          referencia.
        </p>
      </section>
      <section className="login__panel">
        <h1 className="login__heading">{title}</h1>
        {children}
      </section>
    </main>
  );
}
