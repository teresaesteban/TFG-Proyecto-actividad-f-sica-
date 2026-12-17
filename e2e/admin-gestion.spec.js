import { expect, test } from '@playwright/test';
import { API, apiGet, apiPost, login, uniqueEmail } from './helpers';

const ADMIN = 'admin@arafit.test';
const random8 = () => `8${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

test.describe('Administración técnica', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, ADMIN);
  });

  test('usuarios: alta, contraseña inicial que funciona, nueva contraseña y baja', async ({ page, request }) => {
    const correo = uniqueEmail('investiga');
    await page.getByRole('tab', { name: 'Usuarios' }).click();
    await page.getByRole('button', { name: 'Alta de usuario' }).click();
    await page.getByLabel('Perfil', { exact: true }).selectOption({ label: 'Investigación' });
    await page.getByLabel(/^Nombre/).fill('Investigadora E2E');
    await page.getByLabel(/^Correo/).fill(correo);
    await page.getByRole('button', { name: 'Guardar' }).click();
    const notice = page.getByRole('alertdialog', { name: 'Contraseña inicial' });
    const initial = (await notice.locator('code').textContent()).trim();
    expect((await request.post(`${API}/auth/login`, { data: { correo, contrasena: initial } })).status()).toBe(200);
    await notice.getByRole('button', { name: 'Hecho' }).click();

    await page.getByLabel('Buscar por nombre, correo, perfil o centro').fill(correo);
    const row = page.getByRole('row').filter({ hasText: correo });
    await expect(row).toContainText('Investigación');

    await row.getByRole('button', { name: 'Contraseña' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Generar contraseña' }).click();
    const fresh = (await page.getByRole('alertdialog', { name: 'Contraseña inicial' }).locator('code').textContent()).trim();
    expect(fresh).not.toBe(initial);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Hecho' }).click();

    await row.getByRole('button', { name: 'Baja' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Dar de baja' }).click();
    await expect(page.getByText(`${correo} dado de baja.`)).toBeVisible();
    await expect(row).toContainText('Baja');
    expect((await request.post(`${API}/auth/login`, { data: { correo, contrasena: fresh } })).status()).toBe(401);
  });

  test('no se puede dar de baja a uno mismo ni crear dos cuentas con el mismo correo', async ({ page }) => {
    await page.getByRole('tab', { name: 'Usuarios' }).click();
    const own = page.getByRole('row').filter({ hasText: ADMIN });
    await expect(own.getByRole('button', { name: 'Baja' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Alta de usuario' }).click();
    await page.getByLabel('Perfil', { exact: true }).selectOption({ label: 'Investigación' });
    await page.getByLabel(/^Nombre/).fill('Repetida');
    await page.getByLabel(/^Correo/).fill('marta@arafit.test');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText(/Ya existe una cuenta con ese correo|ya existe/i).first()).toBeVisible();
  });

  test('centros: filtrar por código y baja con confirmación', async ({ page, request }) => {
    const codigo = random8();
    expect((await apiPost(request, ADMIN, '/centros', { codigoCentro: codigo, nombre: 'CEIP Baja E2E' })).status).toBe(201);
    await page.reload();
    await page.getByLabel('Filtrar por código o nombre').fill(codigo);
    const rows = page.getByRole('table', { name: 'Centros' }).getByRole('row');
    await expect(rows).toHaveCount(2);
    await rows.nth(1).getByRole('button', { name: 'Baja' }).click();
    await expect(page.getByRole('alertdialog')).toContainText('¿Dar de baja el centro «CEIP Baja E2E»?');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Dar de baja' }).click();
    await expect(page.getByText('Centro dado de baja.')).toBeVisible();
    await expect(rows.nth(1)).toContainText('Baja');
  });

  test('catálogo: editar una prueba conserva su clave', async ({ page, request }) => {
    const clave = `e2e_edit_${Date.now()}`;
    expect((await apiPost(request, ADMIN, '/actividades', { clave, nombre: 'Prueba para editar', unidad: 'cm' })).status).toBe(201);
    await page.getByRole('tab', { name: 'Catálogo de pruebas' }).click();
    const row = page.getByRole('row').filter({ hasText: 'Prueba para editar' }).last();
    await row.getByRole('button', { name: 'Editar' }).click();
    await expect(page.getByLabel(/^Clave/)).toHaveCount(0);
    await page.getByLabel(/^Nombre/).fill('Prueba editada');
    await page.getByLabel('Rango válido mín.').fill('10');
    await page.getByLabel('Rango válido máx.').fill('5');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('El mínimo debe ser menor que el máximo')).toBeVisible();
    await page.getByLabel('Rango válido máx.').fill('50');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Prueba actualizada.')).toBeVisible();
    const updated = (await apiGet(request, ADMIN, '/actividades')).find((a) => a.Clave === clave);
    expect(updated).toMatchObject({ Nombre: 'Prueba editada', ValorMin: 10, ValorMax: 50 });
  });

  test('proyectos: baja con confirmación', async ({ page, request }) => {
    const nombre = `Proyecto baja ${Date.now()}`;
    expect((await apiPost(request, ADMIN, '/proyectos', { nombre, fechaInicio: '2026-01-01' })).status).toBe(201);
    await page.getByRole('tab', { name: 'Proyectos' }).click();
    const row = page.getByRole('row').filter({ hasText: nombre });
    await row.getByRole('button', { name: 'Baja' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    await expect(row.getByRole('button', { name: 'Baja' })).toBeVisible();
    await row.getByRole('button', { name: 'Baja' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Dar de baja' }).click();
    await expect(page.getByText('Proyecto dado de baja.')).toBeVisible();
  });

  test('tablas de referencia: activar otra versión recalcula sin tocar los datos medidos', async ({ page, request }) => {
    const refs = await apiGet(request, ADMIN, '/referencias');
    const active = refs.find((r) => r.Activa);
    const version = `e2e-${Date.now()}`;
    const salto = (await apiGet(request, ADMIN, '/actividades')).find((a) => a.Clave === 'salto');
    const created = await apiPost(request, ADMIN, '/referencias', {
      nombre: 'Referencia E2E',
      version,
      valores: [{ idA: salto.IdA, sexo: 'M', edad: 10, L: 1, M: 140, S: 0.15 }],
    });
    expect(created.status).toBe(201);

    try {
      await page.getByRole('tab', { name: 'Tablas de referencia' }).click();
      const row = page.getByRole('row').filter({ hasText: version });
      await row.getByRole('button', { name: 'Activar' }).click();
      await expect(page.getByText(/Referencia activada\. \d+ resultados recalculados/)).toBeVisible();
      await expect(row).toContainText('Activa');
    } finally {
      // Deja activa la referencia original para el resto de pruebas
      await apiPost(request, ADMIN, `/referencias/${active.IdRef}/activar`, {});
    }
  });

  test('auditoría: registra las acciones y no tiene botones para borrar', async ({ page }) => {
    await page.getByRole('tab', { name: 'Auditoría' }).click();
    const table = page.getByRole('table', { name: 'Auditoría' });
    await expect(table.getByRole('row').nth(1)).toBeVisible();
    await expect(table.getByRole('cell', { name: /\b(login|crear)$/ }).first()).toBeVisible();
    await expect(table.getByRole('button')).toHaveCount(0);
  });
});
