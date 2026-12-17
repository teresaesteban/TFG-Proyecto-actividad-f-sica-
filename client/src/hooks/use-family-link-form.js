import { useLinkFamily } from '@/hooks/use-family';
import { useForm } from '@/hooks/use-form';
import { rules } from '@/utils/validators';

const SCHEMA = {
  codigo: [
    rules.required('Escribe el código que te ha dado el centro'),
    rules.pattern(/^[A-Za-z0-9]{4,32}$/, 'El código solo tiene letras y números (mínimo 4)'),
  ],
};

export function useFamilyLinkForm() {
  const form = useForm({ codigo: '' }, SCHEMA);
  const link = useLinkFamily();

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!form.check()) return;
    link.mutate(form.values.codigo.trim().toUpperCase(), { onSuccess: () => form.reset() });
  };

  return { form, link, handleSubmit };
}
