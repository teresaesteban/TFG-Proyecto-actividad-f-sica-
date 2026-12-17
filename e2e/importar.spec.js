import { expect, test } from '@playwright/test';
import { API, login } from './helpers';

async function studentIds(request) {
  const login = await request.post(`${API}/auth/login`, { data: { correo: 'direccion1@arafit.test', contrasena: 'arafit-demo' } });
  const { token } = await login.json();
  const students = await (await request.get(`${API}/escolares`, { headers: { Authorization: `Bearer ${token}` } })).json();
  return students.map((s) => s.idI);
}

const upload = (page, name, text) =>
  page.getByLabel('Fichero CSV').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(text, 'utf8') });

test.describe('Importar CSV (Administración)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'admin@arafit.test');
    await page.getByRole('tab', { name: 'Importar CSV' }).click();
  });

  test('comprueba el fichero antes de importar y señala cada error con su línea', async ({ page, request }) => {
    const [a, b] = await studentIds(request);
    const day = `2026-0${1 + Math.floor(Math.random() * 8)}-1${Math.floor(Math.random() * 9)}`;
    const csv = [
      'idI;prueba;valor;fecha;observacion',
      `${a};salto;121,5;${day};`,
      `${b};salto;diez;${day};`,
      `${b};inventada;10;${day};`,
    ].join('\r\n');
    await upload(page, 'mediciones.csv', `﻿${csv}`);
    await expect(page.getByText(/1\s+filas correctas y\s+2\s+con errores/)).toBeVisible();
    await expect(page.getByText('Línea 3: Valor no numérico: diez')).toBeVisible();
    await expect(page.getByText(/Línea 4: Prueba desconocida/)).toBeVisible();

    await page.getByRole('button', { name: 'Importar 1 filas correctas' }).click();
    await expect(page.getByText(/Importadas 1 mediciones de «mediciones.csv»/)).toBeVisible();
  });

  test('columnas que faltan y ficheros que no son CSV', async ({ page }) => {
    await upload(page, 'mal.csv', 'idI,prueba,valor\n1,salto,10');
    await expect(page.getByText(/Faltan columnas en la primera línea: fecha/)).toBeVisible();
    await upload(page, 'foto.png', 'no es un csv');
    await expect(page.getByText(/El fichero debe ser .csv/)).toBeVisible();
  });
});
