import { useState } from 'react';
import { Brand } from '@/components/layout/brand/brand';
import { ChangePassword } from '@/components/layout/change-password/change-password';
import { ConnectionStatus } from '@/components/layout/connection-status/connection-status';
import { MainNav } from '@/components/layout/main-nav/main-nav';
import { Icon } from '@/components/ui/icon/icon';
import { PROFILE_LABELS, PROFILES } from '@/constants/profiles';
import { NAV_BY_PROFILE } from '@/constants/routes';
import './app-header.scss';

// Barra superior en móvil, barra lateral fija en escritorio. La navegación pasa a pestañas inferiores en móvil.
export function AppHeader({ user, onLogout }) {
  const [changingPassword, setChangingPassword] = useState(false);

  return (
    <header className="app-header">
      <Brand />
      <div className="app-header__status">{user.perfil === PROFILES.TEACHER && <ConnectionStatus />}</div>
      <MainNav links={NAV_BY_PROFILE[user.perfil]} />
      <div className="app-header__user">
        <span className="app-header__avatar" aria-hidden="true">
          {user.nombre.charAt(0)}
        </span>
        <span className="app-header__who">
          <strong>{user.nombre}</strong>
          <small>{PROFILE_LABELS[user.perfil]}</small>
        </span>
        <button
          type="button"
          className="app-header__logout app-header__password"
          onClick={() => setChangingPassword(true)}
          aria-label="Cambiar contraseña"
          title="Cambiar contraseña"
        >
          <Icon name="key" size={20} />
        </button>
        <button type="button" className="app-header__logout" onClick={onLogout} aria-label="Salir" title="Salir">
          <Icon name="logout" size={20} />
        </button>
      </div>
      {changingPassword && <ChangePassword onClose={() => setChangingPassword(false)} />}
    </header>
  );
}
