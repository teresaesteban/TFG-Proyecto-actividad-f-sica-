import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { API, apiGet, login, newFamilyCode, uniqueEmail } from './helpers';

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Descarga el PDF del informe y comprueba que es un PDF de verdad. */
async function openPdf(page) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Descargar PDF' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^informe-arafit-\d+.*\.pdf$/);
  const bytes = readFileSync(await download.path());
  expect(bytes.subarray(0, 5).toString()).toBe('%PDF-');
}

test.describe('Informes del centro', () => {
  test('Dirección: informe individual con pruebas, fechas y PDF', async ({ page }) => {
    await login(page, 'direccion1@arafit.test');
    await page.goto('/informe');
    await page.getByLabel('Grupo').selectOption({ label: '4.º Primaria A' });
    const escolar = page.getByLabel('Escolar');
    await expect(escolar.locator('option')).not.toHaveCount(0);
    const name = (await escolar.locator('option:checked').textContent()).trim();
    await expect(page.getByRole('heading', { name, level: 2 })).toBeVisible();
    await expect(page.locator('article.test-card').first()).toBeVisible();
    await expect(page.getByText(/Referencia: .+\(v.+\)/)).toBeVisible();
    await expect(page.getByLabel('Fecha de medición')).toBeVisible();
    await openPdf(page);

    // Cambiar de escolar cambia el informe
    const options = await escolar.locator('option').allTextContents();
    if (options.length > 1) {
      await escolar.selectOption({ index: 1 });
      await expect(page.getByRole('heading', { name: options[1].trim(), level: 2 })).toBeVisible();
    }
  });

  test('informe de aula: resumen sin nombres y aviso de k-anonimato', async ({ page, request }) => {
    await login(page, 'marta@arafit.test');
    await page.goto('/aula');
    await page.getByLabel('Grupo').selectOption({ label: '4.º Primaria A' });
    await expect(page.getByRole('heading', { name: '4.º Primaria A', level: 2 })).toBeVisible();
    await expect(page.getByText(/k-anonimato/)).toBeVisible();
    const cards = page.locator('article.test-card');
    await expect(cards.first()).toBeVisible();
    await expect(cards.filter({ hasText: /Mediana|Oculto/ }).first()).toBeVisible();
    // Ningún nombre de escolar en el informe de aula
    const students = await apiGet(request, 'direccion1@arafit.test', '/escolares');
    const main = page.getByRole('main');
    for (const s of students.slice(0, 10)) await expect(main.getByText(`${s.nombre} ${s.apellido1}`)).toHaveCount(0);
  });

  test('una medición capturada en pista aparece en el informe individual', async ({ page }) => {
    await login(page, 'marta@arafit.test');
    await page.getByLabel('Grupo').selectOption({ label: '4.º Primaria A' });
    await page.getByLabel('Prueba').selectOption({ label: 'Salto horizontal (cm)' });
    const input = page.getByRole('textbox', { name: /^Valor de / }).nth(2);
    const name = (await input.getAttribute('aria-label')).replace('Valor de ', '');
    await input.fill('157');
    await input.press('Enter');
    const row = page.getByRole('row').filter({ has: page.getByRole('textbox', { name: `Valor de ${name}`, exact: true }) });
    await expect(row.getByText('Medido · sincronizado')).toBeVisible();
    await expect(input).toHaveValue('157');
    await expect(page.getByText(/0 pendientes/)).toBeVisible();

    await page.goto('/informe');
    await page.getByLabel('Grupo').selectOption({ label: '4.º Primaria A' });
    // El selector muestra el nombre completo (con segundo apellido).
    const escolar = page.getByLabel('Escolar');
    await expect(escolar.locator('option', { hasText: name })).toHaveCount(1);
    const label = (await escolar.locator('option').allTextContents()).find((text) => text.trim().startsWith(name));
    await escolar.selectOption({ label: label.trim() });
    await page.getByLabel('Fecha de medición').selectOption(localToday());
    const card = page.locator('article.test-card').filter({ hasText: 'Salto horizontal' });
    await expect(card).toContainText('157');
  });
});

test.describe('Familias', () => {
  test('una familia nueva ve el informe de su hijo, lo descarga y vincula otro con un código', async ({ page, request }) => {
    // Cuenta de familia nueva (con un código del centro) para no tocar la de demostración
    const correo = uniqueEmail('familia');
    const res = await request.post(`${API}/familia/registro`, {
      data: { codigo: await newFamilyCode(request), nombre: 'Familia E2E', correo, contrasena: 'familia-2026' },
    });
    expect(res.ok()).toBeTruthy();

    await login(page, correo, 'familia-2026');
    await expect(page.getByRole('heading', { name: 'Mi informe', level: 1 })).toBeVisible();
    await expect(page.getByLabel('Escolar').locator('option')).toHaveCount(1);
    await expect(page.locator('article.test-card').first().or(page.getByText('Aún no hay mediciones'))).toBeVisible();
    await openPdf(page);

    const field = page.getByLabel('Código de vinculación entregado por el centro');
    await field.fill('NOEXISTE1');
    await page.getByRole('button', { name: 'Vincular' }).click();
    await expect(page.getByText(/Código no válido o ya utilizado/)).toBeVisible();

    await field.fill(await newFamilyCode(request));
    await page.getByRole('button', { name: 'Vincular' }).click();
    await expect(page.getByText('Escolar vinculado a tu cuenta.')).toBeVisible();
    await expect(page.getByLabel('Escolar').locator('option')).toHaveCount(2);
  });

  test('una familia no puede abrir el informe de un escolar que no es suyo (API)', async ({ request }) => {
    const login = await request.post(`${API}/auth/login`, { data: { correo: 'familia@arafit.test', contrasena: 'arafit-demo' } });
    const headers = { Authorization: `Bearer ${(await login.json()).token}` };
    const mine = await (await request.get(`${API}/familia/escolares`, { headers })).json();
    const other = await request.get(`${API}/escolares/${mine[0].idI + 1}/informe`, { headers });
    expect(other.status()).toBe(403);
  });
});
