import { expect, test } from '@playwright/test';
import { apiGet, apiPost, login, randomPastDate } from './helpers';

const rowOf = (page, name) => page.getByRole('row').filter({ has: page.getByRole('textbox', { name: `Valor de ${name}`, exact: true }) });

/** Escolares del grupo 1.º ESO A (asignado a Marta y a Jorge) y la prueba de salto. */
async function setup(request) {
  const groups = await apiGet(request, 'marta@arafit.test', '/grupos');
  const group = groups.find((g) => g.Curso === '1.º ESO' && g.Etiqueta === 'A');
  const boot = await apiGet(request, 'marta@arafit.test', '/bootstrap');
  const students = boot.escolares.filter((s) => s.idGr === group.IdGr);
  const salto = boot.actividades.find((a) => a.Clave === 'salto');
  return { group, students, salto };
}

const syncAs = (request, correo, item) =>
  apiPost(request, correo, '/registros/sync', {
    registros: [{ idCliente: `e2e-${correo}-${Date.now()}-${Math.random()}`.replace(/[^\w-]/g, ''), ...item }],
  });

test.describe('Captura: casos de pista', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'marta@arafit.test');
    await page.getByLabel('Grupo').selectOption({ label: '1.º ESO A' });
    await page.getByLabel('Prueba').selectOption({ label: 'Salto horizontal (cm)' });
  });

  test('marcar ausente', async ({ page, request }) => {
    const { students } = await setup(request);
    const name = students.at(-1).nombre;
    await page.getByLabel('Fecha de la sesión').fill(randomPastDate());
    await page.getByRole('checkbox', { name: `${name} ausente` }).click();
    await expect(rowOf(page, name).getByText('No medido (ausente)')).toBeVisible();
    await page.getByRole('checkbox', { name: `${name} ausente` }).click();
    await expect(rowOf(page, name).getByText('Sin medir')).toBeVisible();
  });

  test('sin conexión: guarda en el dispositivo y sincroniza al volver la conexión', async ({ page, context, request }) => {
    const { students } = await setup(request);
    const name = students.at(-2).nombre;
    await page.getByLabel('Fecha de la sesión').fill(randomPastDate());
    await expect(rowOf(page, name).getByText('Sin medir')).toBeVisible();

    await context.setOffline(true);
    await expect(page.getByText('Sin conexión')).toBeVisible();
    const input = page.getByRole('textbox', { name: `Valor de ${name}`, exact: true });
    await input.fill('171,5');
    await input.press('Enter');
    await expect(rowOf(page, name).getByText('Medido · pendiente de sincronizar')).toBeVisible();
    await expect(page.getByText(/1 pendiente\b/)).toBeVisible();

    await context.setOffline(false);
    await expect(rowOf(page, name).getByText('Medido · sincronizado')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/0 pendientes/)).toBeVisible();
  });

  test('no deja corregir una medición registrada por otro docente', async ({ page, request }) => {
    const { students, salto } = await setup(request);
    const date = randomPastDate();
    const student = students[1];
    const r = await syncAs(request, 'jorge@arafit.test', { idI: student.idI, idA: salto.IdA, lectura: 150, fechaLectura: date });
    expect(r.body.resultados[0].estado).toBe('creado');

    await page.getByLabel('Fecha de la sesión').fill(date);
    const input = page.getByRole('textbox', { name: `Valor de ${student.nombre}`, exact: true });
    await expect(input).toHaveValue('150');
    await input.fill('160');
    await input.press('Enter');
    await expect(page.getByText('Esa medición la registró otra persona: solo puedes corregir las tuyas.')).toBeVisible();
  });

  test('conflicto entre dos docentes: se conservan ambos y se elige el válido', async ({ page, request }) => {
    const { students, salto } = await setup(request);
    const date = randomPastDate();
    const student = students[2];
    const a = await syncAs(request, 'jorge@arafit.test', { idI: student.idI, idA: salto.IdA, lectura: 150, fechaLectura: date });
    const b = await syncAs(request, 'marta@arafit.test', { idI: student.idI, idA: salto.IdA, lectura: 155, fechaLectura: date });
    expect([a.body.resultados[0].estado, b.body.resultados[0].estado]).toEqual(['creado', 'conflicto']);

    await page.reload();
    const table = page.getByRole('table', { name: 'Conflictos de sincronización' });
    const rows = table.getByRole('row').filter({ hasText: date }).filter({ hasText: student.nombre });
    await expect(rows).toHaveCount(2);
    await rows.filter({ hasText: '155' }).getByRole('button', { name: 'Es el válido' }).click();
    await expect(rows.filter({ hasText: '155' })).toContainText('Válido');
    await expect(rows.filter({ hasText: '150' }).getByRole('button', { name: 'Es el válido' })).toBeVisible();
  });
});
