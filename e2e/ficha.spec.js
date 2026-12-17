import { expect, test } from '@playwright/test';
import { apiGet, login, randomPastDate } from './helpers';

const field = (page, name) => page.getByRole('textbox', { name: new RegExp(name) });
const rowOf = (page, name) => page.locator('.sheet-section__row').filter({ has: field(page, name) });
const scores = (page) => page.getByRole('region', { name: '2. Puntuaciones de las pruebas' });

/** Grupo 1.º ESO A (de Marta), sus escolares y las pruebas medibles. */
async function setup(request) {
  const boot = await apiGet(request, 'marta@arafit.test', '/bootstrap');
  const group = boot.grupos.find((g) => g.Curso === '1.º ESO' && g.Etiqueta === 'A');
  const students = boot.escolares.filter((s) => s.idGr === group.IdGr);
  return { boot, group, students };
}

async function openSheet(page, studentName, date) {
  await page.goto('/ficha');
  await expect(page.getByRole('heading', { name: 'Ficha individual', level: 1 })).toBeVisible();
  await page.getByLabel('Curso').selectOption({ label: '1.º ESO A' });
  await page.getByLabel('Nombre Apellido / ID').selectOption({ label: studentName });
  await page.getByLabel('Fecha de la prueba').fill(date);
}

test.describe('Ficha individual (profesorado), como el formulario de FitBack', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'marta@arafit.test');
  });

  test('información personal, puntuaciones e informe al guardar', async ({ page, request }) => {
    const { boot, group, students } = await setup(request);
    const student = students[3];
    const date = randomPastDate();
    await openSheet(page, student.nombre, date);

    // 1. Información personal: fecha de nacimiento y género del escolar (datos de Dirección)
    const [person] = (await apiGet(request, 'marta@arafit.test', `/escolares?grupo=${group.IdGr}`)).filter((s) => s.idI === student.idI);
    const personal = page.getByRole('region', { name: '1. Información personal' });
    await expect(personal).toContainText(person.fechaNac.split('-').reverse().join('.'));
    await expect(personal.getByRole('radio', { name: person.sexo === 'F' ? 'Femenino' : 'Masculino' })).toBeChecked();

    // 2. Puntuaciones: todas las pruebas en el orden de FitBack, con lo que mide cada una
    const rows = scores(page).locator('.sheet-section__row');
    await expect(rows).toHaveCount(boot.actividades.length + 1); // + IMC
    const texts = await rows.allTextContents();
    const at = (name) => texts.findIndex((text) => text.includes(name));
    expect(at('Talla')).toBe(0);
    expect(at('Peso')).toBeLessThan(at('Perímetro de cintura'));
    expect(at('Perímetro de cintura')).toBeLessThan(at('ida y vuelta'));
    expect(at('ida y vuelta')).toBeLessThan(at('Salto horizontal'));
    await expect(rowOf(page, 'Salto horizontal')).toContainText('Potencia muscular');
    await expect(rowOf(page, 'ida y vuelta')).toContainText('Capacidad cardiorrespiratoria');
    await rowOf(page, 'Salto horizontal').getByText('Cómo se hace').click();
    await expect(page.getByText(/Pies juntos y sin carrerilla/)).toBeVisible();
    await expect(page.getByText(/0 de \d+ pruebas registradas/)).toBeVisible();

    await field(page, 'Talla').fill('152');
    await field(page, 'Talla').press('Enter');
    await expect(field(page, 'Peso')).toBeFocused();
    await field(page, 'Peso').fill('45');
    await expect(scores(page).locator('output')).toHaveText('19,5');
    await field(page, 'Salto horizontal').fill('163,5');
    await page.getByRole('button', { name: 'Guardar y ver informe' }).click();

    // 3. Informe del escolar con lo que se acaba de guardar
    await expect(page.getByText(`Ficha de ${student.nombre} guardada.`)).toBeVisible();
    const report = page.getByRole('region', { name: '3. Informe' });
    await expect(report.locator('article.test-card').filter({ hasText: 'Salto horizontal' })).toContainText('163.5');
    await expect(report.getByText(`medición del ${date}`)).toBeVisible();
    for (const name of ['Talla', 'Peso', 'Salto horizontal']) {
      await expect(rowOf(page, name).getByText('Medido · sincronizado')).toBeVisible();
    }
    await expect(page.getByText(/3 de \d+ pruebas registradas/)).toBeVisible();
    await expect(page.getByText(/0 pendientes/)).toBeVisible();

    // En el servidor una sola vez
    const salto = boot.actividades.find((a) => a.Clave === 'salto');
    const records = await apiGet(request, 'marta@arafit.test', `/registros?grupo=${group.IdGr}&actividad=${salto.IdA}&fecha=${date}`);
    expect(records.filter((r) => r.idI === student.idI).map((r) => r.lectura)).toEqual([163.5]);

    // Al volver a la ficha, los valores se cargan y se pueden corregir
    await page.reload();
    await openSheet(page, student.nombre, date);
    await expect(field(page, 'Salto horizontal')).toHaveValue('163.5');
    await field(page, 'Salto horizontal').fill('170');
    await page.getByRole('button', { name: 'Guardar y ver informe' }).click();
    await expect(
      page.getByRole('region', { name: '3. Informe' }).locator('article.test-card').filter({ hasText: 'Salto horizontal' }),
    ).toContainText('170');
    const after = await apiGet(request, 'marta@arafit.test', `/registros?grupo=${group.IdGr}&actividad=${salto.IdA}&fecha=${date}`);
    expect(after.filter((r) => r.idI === student.idI).map((r) => r.lectura)).toEqual([170]);
  });

  test('valida los valores y la fecha', async ({ page, request }) => {
    const { students } = await setup(request);
    await openSheet(page, students[4].nombre, randomPastDate());

    await field(page, 'Salto horizontal').fill('abc');
    await field(page, 'Salto horizontal').press('Enter');
    await expect(page.getByText('Salto horizontal: Introduce un número válido')).toBeVisible();

    await field(page, 'Salto horizontal').fill('900');
    await expect(rowOf(page, 'Salto horizontal').getByText('Fuera de rango: revisa el valor')).toBeVisible();
    // Un campo vacío no muestra avisos
    await expect(rowOf(page, 'Talla').getByRole('alert')).toHaveCount(0);

    await page.getByLabel('Fecha de la prueba').fill('2099-01-01');
    await expect(page.getByText('La fecha de la sesión no puede ser futura')).toBeVisible();
    await field(page, 'Salto horizontal').fill('150');
    await page.getByRole('button', { name: 'Guardar y ver informe' }).click();
    await expect(page.getByRole('region', { name: '3. Informe' })).toHaveCount(0);
    await expect(rowOf(page, 'Salto horizontal').getByText('Sin medir')).toBeVisible();
  });

  test('pasa de un escolar al siguiente y marca pruebas no realizadas', async ({ page, request }) => {
    const { students } = await setup(request);
    await openSheet(page, students[0].nombre, randomPastDate());
    await expect(page.getByRole('button', { name: '← Anterior' })).toBeDisabled();
    await expect(page.getByText(`Escolar 1 de ${students.length}`)).toBeVisible();

    await page.getByRole('button', { name: 'Siguiente →' }).click();
    await expect(page.getByLabel('Nombre Apellido / ID')).toHaveValue(String(students[1].idI));
    await expect(page.getByText(`Escolar 2 de ${students.length}`)).toBeVisible();

    await page.getByRole('checkbox', { name: /ida y vuelta.*: no realizada/ }).click();
    await expect(rowOf(page, 'ida y vuelta').getByText('No medido (ausente)')).toBeVisible();

    // Lo tecleado sin guardar no pasa a la ficha de otro escolar
    await field(page, 'Peso').fill('40');
    await page.getByRole('button', { name: '← Anterior' }).click();
    await expect(field(page, 'Peso')).toHaveValue(/^(?!40$)/);
  });

  test('sin conexión guarda la ficha en el dispositivo y sincroniza al volver', async ({ page, context, request }) => {
    const { students } = await setup(request);
    await openSheet(page, students[5].nombre, randomPastDate());
    await expect(rowOf(page, 'Talla').getByText('Sin medir')).toBeVisible();

    await context.setOffline(true);
    await field(page, 'Talla').fill('149');
    await field(page, 'Peso').fill('41,2');
    await page.getByRole('button', { name: 'Guardar y ver informe' }).click();
    await expect(page.getByText('Ficha guardada en el dispositivo. El informe se verá al recuperar la conexión.')).toBeVisible();
    await expect(rowOf(page, 'Talla').getByText('Medido · pendiente de sincronizar')).toBeVisible();
    await expect(page.getByText(/2 pendientes/)).toBeVisible();

    await context.setOffline(false);
    await expect(rowOf(page, 'Peso').getByText('Medido · sincronizado')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/0 pendientes/)).toBeVisible();
    await expect(page.getByText(`Ficha de ${students[5].nombre} guardada.`)).toBeVisible();
  });
});
