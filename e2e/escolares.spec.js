import { expect, test } from '@playwright/test';
import { API, apiGet, apiPost, login, randomNif, uniqueEmail } from './helpers';

const DIRECCION = 'direccion1@arafit.test';

test.describe('Escolares (Dirección)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, DIRECCION);
    await expect(page.getByRole('heading', { name: 'Escolares y docentes', level: 1 })).toBeVisible();
  });

  test('buscar filtra la lista y avisa si no hay coincidencias', async ({ page }) => {
    const table = page.getByRole('table', { name: 'Escolares del grupo' });
    const first = (await table.getByRole('row').nth(1).getByRole('cell').nth(1).textContent()).trim();
    await page.getByLabel('Buscar').fill(first.split(' ')[0]);
    await expect(table.getByRole('row').filter({ hasText: first })).toBeVisible();
    await page.getByLabel('Buscar').fill('zzzz-nadie');
    await expect(page.getByText('No hay escolares que coincidan.')).toBeVisible();
  });

  test('alta completa, aviso de duplicado, código de familia y baja con confirmación', async ({ page }) => {
    const nif = randomNif();
    const apellido = `E2E${Date.now().toString().slice(-6)}`;
    const alta = async () => {
      await page.getByRole('button', { name: 'Alta de escolar' }).click();
      await page.getByLabel('NIF/NIE (opcional)').fill(nif);
      await page.getByLabel(/^Nombre/).fill('Lucía');
      await page.getByLabel(/^Primer apellido/).fill(apellido);
      await page.getByLabel(/^Fecha de nacimiento/).fill('2015-03-10');
      await page.getByRole('button', { name: 'Guardar' }).click();
    };

    await alta();
    await expect(page.getByText(/Escolar dado de alta\. Clave sintética \(IdI\): \d+/)).toBeVisible();
    const row = page.getByRole('row').filter({ hasText: apellido });
    await expect(row).toContainText(nif);

    // Mismo NIF: la aplicación pregunta si es la misma persona
    await alta();
    await expect(page.getByText(/Posible duplicado/)).toBeVisible();
    await page.getByRole('button', { name: 'Sí, reutilizar' }).click();
    await expect(page.getByText(/Se reutiliza el escolar existente/)).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: apellido })).toHaveCount(1);

    await row.getByRole('button', { name: 'Código familia' }).click();
    await expect(page.getByText(/Código de vinculación para la familia: [A-Z0-9]{6,}/)).toBeVisible();

    await row.getByRole('button', { name: 'Baja' }).click();
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText(`¿Dar de baja a Lucía ${apellido}?`);
    await dialog.getByRole('button', { name: 'Dar de baja' }).click();
    await expect(page.getByRole('row').filter({ hasText: apellido })).toHaveCount(0);
    await page.getByLabel('Ver bajas').check();
    await expect(page.getByRole('row').filter({ hasText: apellido })).toContainText('Baja');
  });

  test('cancelar la baja no da de baja a nadie', async ({ page }) => {
    const table = page.getByRole('table', { name: 'Escolares del grupo' });
    const row = table.getByRole('row').nth(1);
    const name = (await row.getByRole('cell').nth(1).textContent()).trim();
    await row.getByRole('button', { name: 'Baja' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('alertdialog')).toBeHidden();
    await expect(table.getByRole('row').filter({ hasText: name })).toContainText('Alta');
  });
});

/** Docente nuevo creado por API para no tocar a los de demostración. */
async function newTeacher(request) {
  const apellido = `Doc${Date.now().toString().slice(-6)}`;
  const correo = uniqueEmail('docente');
  const r = await apiPost(request, DIRECCION, '/docentes', { nif: randomNif(), nombre: 'Prueba', apellido1: apellido, correo });
  expect(r.status).toBe(201);
  return { idPA: r.body.idPA, apellido, correo, contrasena: r.body.contrasenaInicial };
}

test.describe('Docentes (Dirección)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, DIRECCION);
    await page.getByRole('tab', { name: 'Docentes' }).click();
  });

  test('asignar grupos, nueva contraseña y baja con confirmación', async ({ page, request }) => {
    const teacher = await newTeacher(request);
    await page.reload();
    await page.getByRole('tab', { name: 'Docentes' }).click();
    const row = page.getByRole('row').filter({ hasText: teacher.apellido });

    await row.getByRole('button', { name: 'Grupos' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('checkbox', { name: '4.º Primaria A' }).check();
    await dialog.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Grupos asignados.')).toBeVisible();
    await expect(row).toContainText('4.º Primaria A');

    await row.getByRole('button', { name: 'Contraseña' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Generar contraseña' }).click();
    const notice = page.getByRole('alertdialog', { name: 'Contraseña inicial' });
    await expect(notice).toBeVisible();
    const password = (await notice.locator('dd').last().textContent()).trim();
    expect((await request.post(`${API}/auth/login`, { data: { correo: teacher.correo, contrasena: password } })).status()).toBe(200);
    expect((await request.post(`${API}/auth/login`, { data: { correo: teacher.correo, contrasena: teacher.contrasena } })).status()).toBe(
      401,
    );
    await notice.getByRole('button', { name: 'Hecho' }).click();

    await row.getByRole('button', { name: 'Baja' }).click();
    await expect(page.getByRole('alertdialog')).toContainText(`¿Dar de baja a Prueba ${teacher.apellido}?`);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Dar de baja' }).click();
    await expect(page.getByText('Baja registrada.')).toBeVisible();
    await expect(row).toContainText('Baja');
    expect((await request.post(`${API}/auth/login`, { data: { correo: teacher.correo, contrasena: password } })).status()).toBe(401);
  });

  test('baja de un docente con mediciones: obliga a traspasarlas a otro', async ({ page, request }) => {
    const teacher = await newTeacher(request);
    const groups = await apiGet(request, DIRECCION, '/grupos');
    const group = groups.find((g) => g.Curso === '4.º Primaria');
    await apiPost(request, DIRECCION, `/docentes/${teacher.idPA}/grupos`, { grupos: [group.IdGr] });
    const students = await apiGet(request, DIRECCION, `/escolares?grupo=${group.IdGr}`);
    const activities = await apiGet(request, DIRECCION, '/actividades');
    const sync = await apiPost(
      request,
      teacher.correo,
      '/registros/sync',
      {
        registros: [
          {
            idCliente: `e2e-${Date.now()}`,
            idI: students[0].idI,
            idA: activities.find((a) => a.Clave === 'salto').IdA,
            lectura: 140,
            fechaLectura: '2026-03-02',
          },
        ],
      },
      teacher.contrasena,
    );
    expect(['creado', 'conflicto']).toContain(sync.body.resultados[0].estado);

    await page.reload();
    await page.getByRole('tab', { name: 'Docentes' }).click();
    const row = page.getByRole('row').filter({ hasText: teacher.apellido });
    await row.getByRole('button', { name: 'Baja' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Dar de baja' }).click();

    const transfer = page.getByRole('alertdialog', { name: 'Traspasar registros' });
    await expect(transfer).toContainText('Este docente tiene 1 registros');
    await expect(transfer.getByRole('button', { name: 'Traspasar y dar de baja' })).toBeDisabled();
    await transfer.getByLabel('Docente destino').selectOption({ index: 1 });
    await transfer.getByRole('button', { name: 'Traspasar y dar de baja' }).click();
    await expect(page.getByText('Baja registrada · 1 registros traspasados.')).toBeVisible();
    await expect(row).toContainText('Baja');
  });
});
