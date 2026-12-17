import { expect, test } from '@playwright/test';
import { login } from './helpers';

/** Fila de la tabla de captura del escolar al que pertenece ese campo de valor. */
async function rowOf(page, input) {
  const name = await input.getAttribute('aria-label');
  return page.getByRole('row').filter({ has: page.getByRole('textbox', { name, exact: true }) });
}

test.describe('Captura en pista (Profesorado)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'marta@arafit.test');
    await expect(page.getByRole('heading', { name: 'Captura por grupo' })).toBeVisible();
  });

  test('texto en vez de número: aviso y no se guarda', async ({ page }) => {
    const input = page.getByRole('textbox', { name: /^Valor de / }).first();
    await input.fill('doce');
    await input.press('Enter');
    await expect(page.getByText('Introduce un número válido')).toBeVisible();
  });

  test('valor fuera de rango: avisa pero se guarda', async ({ page }) => {
    await page.getByLabel('Prueba').selectOption({ label: 'Salto horizontal (cm)' });
    const input = page.getByRole('textbox', { name: /^Valor de / }).nth(1);
    await input.fill('5');
    await expect(page.getByText(/Fuera de rango|Valor inusual/).first()).toBeVisible();
    await input.press('Enter');
    const row = await rowOf(page, input);
    await expect(row.getByText(/Medido/)).toBeVisible();
  });

  test('fecha de sesión futura: no deja guardar', async ({ page }) => {
    await page.getByLabel('Fecha de la sesión').fill('2999-01-01');
    await expect(page.getByText('La fecha de la sesión no puede ser futura')).toBeVisible();
    const input = page.getByRole('textbox', { name: /^Valor de / }).first();
    await input.fill('100');
    await input.press('Enter');
    const row = await rowOf(page, input);
    await expect(row.getByText('Sin medir')).toBeVisible();
  });
});
