import { expect, test } from '@playwright/test';
import { createAccount, lastResetLink, login, logout, newFamilyCode, uniqueEmail } from './helpers';

test.describe('Acceso', () => {
  test('correo con formato incorrecto: aviso en el campo y no se envía', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Correo electrónico').fill('marta@');
    await page.getByLabel('Contraseña', { exact: true }).fill('loquesea');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText('Escribe un correo válido')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acceso' })).toBeVisible();
  });

  test('contraseña incorrecta: mensaje claro', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Correo electrónico').fill('marta@arafit.test');
    await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Correo o contraseña incorrectos' })).toBeVisible();
  });

  test('entra y sale con usuario y contraseña', async ({ page }) => {
    await login(page, 'marta@arafit.test');
    await expect(page.getByRole('heading', { name: 'Captura por grupo' })).toBeVisible();
    await logout(page);
  });

  test('perfil de demostración con un clic', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Dirección del centro.*CEIP Río Ebro/ }).click();
    await expect(page.getByText('Dirección CEIP Río Ebro').first()).toBeVisible();
  });
});

test.describe('¿Has olvidado tu contraseña?', () => {
  test('rechaza lo que no es un correo (p. ej. "Nombre <correo>")', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: '¿Has olvidado tu contraseña?' }).click();
    await page.getByLabel('Correo electrónico').fill('ARAFIT <arafit.tfg@gmail.com>');
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByText('Escribe un correo válido')).toBeVisible();
  });

  test('flujo completo: correo → enlace → contraseña nueva → entrar', async ({ page, request }) => {
    const { correo } = await createAccount(request);
    await page.goto('/recuperar');
    await page.getByLabel('Correo electrónico').fill(correo);
    await page.getByRole('button', { name: 'Enviar enlace' }).click();
    await expect(page.getByText(/recibirás un enlace/)).toBeVisible();

    const link = await lastResetLink(request, correo);
    await page.goto(link);
    await expect(page.getByRole('heading', { name: 'Elige una contraseña nueva' })).toBeVisible();

    await page.getByLabel('Contraseña nueva', { exact: true }).fill('corta');
    await page.getByLabel('Contraseña nueva', { exact: true }).blur();
    await expect(page.getByText('Mínimo 8 caracteres')).toBeVisible();
    await page.getByLabel('Contraseña nueva', { exact: true }).fill('clave-nueva-2026');
    await page.getByLabel('Repite la contraseña nueva').fill('otra-distinta');
    await page.getByLabel('Repite la contraseña nueva').blur();
    await expect(page.getByText('Las contraseñas no coinciden')).toBeVisible();
    await page.getByLabel('Repite la contraseña nueva').fill('clave-nueva-2026');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.getByText('Contraseña cambiada')).toBeVisible();

    // El enlace ya no vale una segunda vez
    await page.goto(link);
    await page.getByLabel('Contraseña nueva', { exact: true }).fill('otra-mas-2026');
    await page.getByLabel('Repite la contraseña nueva').fill('otra-mas-2026');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.getByText(/no es válido o ha caducado/)).toBeVisible();

    await login(page, correo, 'clave-nueva-2026');
    await expect(page.getByRole('heading', { name: 'Exportar datos pseudonimizados' })).toBeVisible();
  });

  test('el enlace funciona aunque haya otra sesión abierta', async ({ page, request }) => {
    const { correo } = await createAccount(request);
    await login(page, 'elena@arafit.test');
    await request.post('http://localhost:3100/api/auth/olvide-contrasena', { data: { correo } });
    await page.goto(await lastResetLink(request, correo));
    await expect(page.getByRole('heading', { name: 'Elige una contraseña nueva' })).toBeVisible();
  });

  test('enlace inventado: error y opción de pedir otro', async ({ page }) => {
    await page.goto('/restablecer?token=enlace-que-no-existe-0000000000');
    await page.getByLabel('Contraseña nueva', { exact: true }).fill('loquesea-2026');
    await page.getByLabel('Repite la contraseña nueva').fill('loquesea-2026');
    await page.getByRole('button', { name: 'Guardar contraseña' }).click();
    await expect(page.getByText(/no es válido o ha caducado/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Pedir un enlace nuevo' })).toBeVisible();
  });
});

test.describe('Crear cuenta de familia', () => {
  test('valida los campos antes de enviar', async ({ page }) => {
    await page.goto('/registro');
    await page.getByLabel('Código de familia').fill('XX');
    await page.getByLabel('Correo electrónico').fill('no-es-correo');
    await page.getByLabel('Contraseña', { exact: true }).fill('corta');
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page.getByText('Escribe un correo válido')).toBeVisible();
    await expect(page.getByText('Mínimo 8 caracteres')).toBeVisible();
    await expect(page.getByText(/obligatorio/i).first()).toBeVisible();
  });

  test('código que no existe: mensaje claro', async ({ page }) => {
    await page.goto('/registro');
    await page.getByLabel('Código de familia').fill('ZZZZ9999');
    await page.getByLabel(/Nombre/).fill('Familia Prueba');
    await page.getByLabel('Correo electrónico').fill(uniqueEmail('familia'));
    await page.getByLabel('Contraseña', { exact: true }).fill('familia-2026');
    await page.getByLabel('Repite la contraseña').fill('familia-2026');
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page.getByText(/Código no válido o ya utilizado/)).toBeVisible();
  });

  test('con un código del centro crea la cuenta y entra a ver el informe', async ({ page, request }) => {
    const correo = uniqueEmail('familia');
    const codigo = await newFamilyCode(request);
    await page.goto('/registro');
    await page.getByLabel('Código de familia').fill(codigo.toLowerCase());
    await page.getByLabel(/Nombre/).fill('Familia Prueba');
    await page.getByLabel('Correo electrónico').fill(correo);
    await page.getByLabel('Contraseña', { exact: true }).fill('familia-2026');
    await page.getByLabel('Repite la contraseña').fill('familia-2026');
    await page.getByRole('button', { name: 'Crear cuenta' }).click();
    await expect(page.getByRole('heading', { name: 'Mi informe' })).toBeVisible();
    await logout(page);
    await login(page, correo, 'familia-2026');
  });
});

test.describe('Cambiar contraseña', () => {
  test('exige la actual correcta y que coincidan', async ({ page, request }) => {
    const cuenta = await createAccount(request);
    await login(page, cuenta.correo, cuenta.contrasena);
    await page.getByRole('button', { name: 'Cambiar contraseña' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByLabel('Contraseña actual').fill('mala');
    await dialog.getByLabel('Contraseña nueva', { exact: true }).fill('direccion-2026');
    await dialog.getByLabel('Repite la contraseña nueva').fill('direccion-2026');
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog.getByText('La contraseña actual no es correcta')).toBeVisible();
    await dialog.getByLabel('Contraseña actual').fill(cuenta.contrasena);
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(dialog.getByText('Contraseña cambiada')).toBeVisible();
  });
});
