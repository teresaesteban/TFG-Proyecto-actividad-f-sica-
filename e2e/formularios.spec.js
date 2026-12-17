import { expect, test } from '@playwright/test';
import { login, uniqueEmail } from './helpers';

const random8 = () => `9${String(Math.floor(Math.random() * 1e7)).padStart(7, '0')}`;

test.describe('Administración: formularios', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'admin@arafit.test');
  });

  test('alta de centro: código de 8 cifras y nombre', async ({ page }) => {
    await page.getByRole('button', { name: 'Alta de centro' }).click();
    await page.getByLabel(/^Código de centro/).fill('123');
    await page.getByLabel(/^Nombre/).fill(' ');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('El código de centro tiene 8 cifras')).toBeVisible();
    await expect(page.getByText(/obligatorio/i).first()).toBeVisible();

    const codigo = random8();
    await page.getByLabel(/^Código de centro/).fill(codigo);
    await expect(page.getByText('El código de centro tiene 8 cifras')).toBeHidden();
    await page.getByLabel(/^Nombre/).fill('CEIP Prueba E2E');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Centro creado.')).toBeVisible();
    await expect(page.getByRole('cell', { name: codigo })).toBeVisible();
  });

  test('alta de usuario: correo válido y centro obligatorio para Dirección', async ({ page }) => {
    await page.getByRole('tab', { name: 'Usuarios' }).click();
    await page.getByRole('button', { name: 'Alta de usuario' }).click();
    await page.getByLabel(/^Correo/).fill('sin-arroba');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Escribe un correo válido')).toBeVisible();
    await expect(page.getByText(/obligatorio/i).first()).toBeVisible();
  });

  test('catálogo de pruebas: clave y rangos coherentes', async ({ page }) => {
    await page.getByRole('tab', { name: 'Catálogo de pruebas' }).click();
    await page.getByRole('button', { name: 'Nueva prueba' }).click();
    await page.getByLabel(/^Clave/).fill('Salto Largo');
    await page.getByLabel(/^Nombre/).fill('Salto largo');
    await page.getByLabel('Rango válido mín.').fill('100');
    await page.getByLabel('Rango válido máx.').fill('50');
    await page.getByLabel('Alerta mín.').fill('abc');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Solo minúsculas, números y _')).toBeVisible();
    await expect(page.getByText('El mínimo debe ser menor que el máximo')).toBeVisible();
    await expect(page.getByText('Debe ser un número')).toBeVisible();

    const clave = `e2e_${Date.now()}`;
    await page.getByLabel(/^Clave/).fill(clave);
    await page.getByLabel('Rango válido mín.').fill('0');
    await page.getByLabel('Rango válido máx.').fill('300,5');
    await page.getByLabel('Alerta mín.').fill('10');
    await page.getByLabel('Alerta máx.').fill('400');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Debe estar dentro del rango válido')).toBeVisible();
    await page.getByLabel('Alerta máx.').fill('290');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Prueba añadida al catálogo.')).toBeVisible();
  });

  test('proyecto: la fecha de fin no puede ser anterior a la de inicio', async ({ page }) => {
    await page.getByRole('tab', { name: 'Proyectos' }).click();
    await page.getByRole('button', { name: 'Nuevo proyecto' }).click();
    await page.getByLabel(/^Nombre del proyecto/).fill('Proyecto E2E');
    await page.getByLabel(/^Fecha de inicio/).fill('2026-09-01');
    await page.getByLabel(/^Fecha de fin/).fill('2026-01-01');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('La fecha de fin no puede ser anterior a la de inicio')).toBeVisible();
    await page.getByLabel(/^Fecha de fin/).fill('2027-06-30');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('Proyecto creado.')).toBeVisible();
  });
});

test.describe('Dirección: formularios', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'direccion1@arafit.test');
  });

  test('alta de docente: NIF con letra de control correcta', async ({ page }) => {
    await page.getByRole('tab', { name: 'Docentes' }).click();
    await page.getByRole('button', { name: 'Alta de docente' }).click();
    await page.getByLabel(/^NIF/).fill('12345678A');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('NIF/NIE no válido')).toBeVisible();
    await expect(page.getByText(/obligatorio/i).first()).toBeVisible();

    await page.getByLabel(/^NIF/).fill('12345678Z');
    await page.getByLabel(/^Nombre/).fill('Ana');
    await page.getByLabel(/^Primer apellido/).fill('Docente');
    await page.getByLabel(/^Correo/).fill(uniqueEmail('docente'));
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText(/contraseña inicial/i).first()).toBeVisible();
  });

  test('alta de escolar: obligatorios, NIF y edad escolar', async ({ page }) => {
    await page.getByRole('button', { name: 'Alta de escolar' }).click();
    await page.getByLabel('NIF/NIE (opcional)').fill('0000');
    await page.getByLabel(/^Fecha de nacimiento/).fill(`${new Date().getFullYear() - 1}-01-01`);
    await page.getByRole('button', { name: 'Guardar' }).click();
    await expect(page.getByText('El nombre es obligatorio')).toBeVisible();
    await expect(page.getByText('El primer apellido es obligatorio')).toBeVisible();
    await expect(page.getByText(/La edad debe estar entre 5 y 18 años/)).toBeVisible();
  });
});
