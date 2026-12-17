import { Alert } from '@/components/ui/alert/alert';
import { Button } from '@/components/ui/button/button';
import { TextField } from '@/components/ui/text-field/text-field';
import { Toolbar } from '@/components/ui/toolbar/toolbar';
import { useFamilyLinkForm } from '@/hooks/use-family-link-form';

export function FamilyLinkForm() {
  const { form, link, handleSubmit } = useFamilyLinkForm();

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Toolbar>
        <TextField label="Código de vinculación entregado por el centro" autoCapitalize="characters" {...form.field('codigo')} />
        <Button type="submit" variant="secondary" disabled={link.isPending}>
          Vincular
        </Button>
      </Toolbar>
      {link.isError && <Alert variant="error">{link.error.message}</Alert>}
      {link.isSuccess && <Alert variant="success">Escolar vinculado a tu cuenta.</Alert>}
    </form>
  );
}
