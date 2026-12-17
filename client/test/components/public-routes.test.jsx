import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { PROFILES } from '@/constants/profiles';
import App from '@/containers/app/app';
import { AuthContext } from '@/contexts/auth-context';

function renderApp(path, user = null) {
  const auth = { user, isLoading: false, login: vi.fn(), startSession: vi.fn(), logout: vi.fn() };
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );
}

describe('pantallas sin sesión', () => {
  it('el acceso enlaza a recuperar contraseña y a crear cuenta de familia', () => {
    renderApp('/');
    expect(screen.getByRole('link', { name: /olvidado tu contraseña/i })).toHaveAttribute('href', '/recuperar');
    expect(screen.getByRole('link', { name: /crea tu cuenta/i })).toHaveAttribute('href', '/registro');
  });

  it('/recuperar muestra el formulario de recuperación', () => {
    renderApp('/recuperar');
    expect(screen.getByRole('heading', { name: 'Recuperar la contraseña' })).toBeInTheDocument();
  });

  it('el enlace del correo abre "elige una contraseña nueva" sin sesión', () => {
    renderApp('/restablecer?token=abc');
    expect(screen.getByRole('heading', { name: 'Elige una contraseña nueva' })).toBeInTheDocument();
  });

  it('el enlace del correo también funciona con una sesión abierta', () => {
    renderApp('/restablecer?token=abc', { nombre: 'Marta', perfil: PROFILES.TEACHER });
    expect(screen.getByRole('heading', { name: 'Elige una contraseña nueva' })).toBeInTheDocument();
  });
});
