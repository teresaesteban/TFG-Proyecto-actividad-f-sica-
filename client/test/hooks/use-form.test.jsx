import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TextField } from '@/components/ui/text-field/text-field';
import { useForm } from '@/hooks/use-form';
import { rules } from '@/utils/validators';

const SCHEMA = {
  nombre: [rules.required('El nombre es obligatorio')],
  correo: [rules.required('El correo es obligatorio'), rules.email()],
};

function Form({ onSubmit }) {
  const form = useForm({ nombre: '', correo: '' }, SCHEMA);
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (form.check()) onSubmit(form.values);
      }}
    >
      <TextField label="Nombre" {...form.field('nombre')} />
      <TextField label="Correo" {...form.field('correo')} />
      <button type="submit">Enviar</button>
    </form>
  );
}

describe('useForm', () => {
  it('al enviar muestra los errores de todos los campos, también los no tocados', async () => {
    const onSubmit = vi.fn();
    render(<Form onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Correo'), 'mal');
    await userEvent.click(screen.getByRole('button', { name: 'Enviar' }));
    expect(screen.getByText('El nombre es obligatorio')).toBeInTheDocument();
    expect(screen.getByText(/Escribe un correo válido/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('el aviso aparece al salir del campo y se quita al corregirlo', async () => {
    render(<Form onSubmit={vi.fn()} />);
    const correo = screen.getByLabelText('Correo');
    fireEvent.change(correo, { target: { value: 'mal' } });
    expect(screen.queryByText(/Escribe un correo válido/)).toBeNull();
    fireEvent.blur(correo);
    expect(screen.getByText(/Escribe un correo válido/)).toBeInTheDocument();
    fireEvent.change(correo, { target: { value: 'bien@ejemplo.es' } });
    expect(screen.queryByText(/Escribe un correo válido/)).toBeNull();
  });
});

describe('useForm: clic directo en Enviar', () => {
  it('salir del campo hacia el botón de enviar no pinta el aviso antes del envío', () => {
    render(<Form onSubmit={vi.fn()} />);
    const correo = screen.getByLabelText('Correo');
    fireEvent.change(correo, { target: { value: 'mal' } });
    fireEvent.blur(correo, { relatedTarget: screen.getByRole('button', { name: 'Enviar' }) });
    expect(screen.queryByText(/Escribe un correo válido/)).toBeNull();
  });
});
