import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { Modal } from '@/components/ui/modal/modal';

// La contraseña solo se muestra esta vez: el servidor guarda únicamente su hash.
export function CredentialNotice({ correo, contrasena, onClose, who = 'el usuario', listName = 'la lista' }) {
  return (
    <Modal title="Contraseña inicial" onClose={onClose}>
      <p>
        Entrégale estos datos a {who}. Podrá cambiar la contraseña desde el icono de la llave al entrar, o recuperarla con «¿Has olvidado tu
        contraseña?».
      </p>
      <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 'var(--space-2) var(--space-4)' }}>
        <dt>Correo</dt>
        <dd>{correo}</dd>
        <dt>Contraseña</dt>
        <dd>
          <code style={{ fontSize: 'var(--font-size-lg)', userSelect: 'all' }}>{contrasena}</code>
        </dd>
      </dl>
      <Alert variant="warning">No volverá a mostrarse. Si se pierde, usa «Contraseña» en {listName} para generar otra.</Alert>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Button onClick={onClose}>Hecho</Button>
      </div>
    </Modal>
  );
}
