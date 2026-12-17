import { expect } from '@playwright/test';

export const DEMO_PASSWORD = 'arafit-demo';
export const API = 'http://localhost:3100/api';

/** Entra con correo y contraseña desde la pantalla de acceso. */
export async function login(page, correo, contrasena = DEMO_PASSWORD) {
  await page.goto('/');
  await page.getByLabel('Correo electrónico').fill(correo);
  await page.getByLabel('Contraseña', { exact: true }).fill(contrasena);
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('heading', { name: 'Acceso' })).toBeHidden();
}

export async function logout(page) {
  await page.getByRole('button', { name: 'Salir' }).click();
  await expect(page.getByRole('heading', { name: 'Acceso' })).toBeVisible();
}

/** Correo único, para que cada prueba use sus propios datos y se pueda repetir. */
export const uniqueEmail = (prefix) => `${prefix}.${Date.now()}${Math.floor(Math.random() * 10000)}@ejemplo.es`;

async function apiToken(request, correo, contrasena = DEMO_PASSWORD) {
  const res = await request.post(`${API}/auth/login`, { data: { correo, contrasena } });
  expect(res.ok(), `login API de ${correo}`).toBeTruthy();
  return (await res.json()).token;
}

/** Crea por API (como Administración) una cuenta nueva y devuelve { correo, contrasena }. */
export async function createAccount(request, perfil = 'investigacion') {
  const token = await apiToken(request, 'admin@arafit.test');
  const correo = uniqueEmail(perfil);
  const res = await request.post(`${API}/usuarios`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { nombre: `Prueba ${perfil}`, correo, perfil },
  });
  expect(res.status()).toBe(201);
  return { correo, contrasena: (await res.json()).contrasenaInicial };
}

/** Genera por API (como Dirección del CEIP Río Ebro) un código de familia nuevo. */
export async function newFamilyCode(request) {
  const headers = { Authorization: `Bearer ${await apiToken(request, 'direccion1@arafit.test')}` };
  const students = await (await request.get(`${API}/escolares`, { headers })).json();
  const res = await request.post(`${API}/escolares/${students[0].idI ?? students[0].IdI}/codigo-familia`, { headers });
  expect(res.ok()).toBeTruthy();
  return (await res.json()).codigo;
}

/** Ruta (/restablecer?token=...) del último correo de recuperación enviado a `correo`. */
export async function lastResetLink(request, correo) {
  const mails = await (await request.get(`${API}/e2e/correos`)).json();
  const mail = mails.filter((m) => m.to === correo).at(-1);
  expect(mail, `no se envió correo a ${correo}`).toBeTruthy();
  const url = new URL(mail.text.match(/https?:\/\/\S+\/restablecer\?token=[\w-]+/)[0]);
  return url.pathname + url.search;
}

/** Cabeceras de autorización de un usuario (para preparar datos por API). */
export async function authHeaders(request, correo, contrasena = DEMO_PASSWORD) {
  return { Authorization: `Bearer ${await apiToken(request, correo, contrasena)}` };
}

/** GET/POST a la API como un usuario; devuelve el JSON. */
export async function apiGet(request, correo, path) {
  const res = await request.get(`${API}${path}`, { headers: await authHeaders(request, correo) });
  expect(res.ok(), `GET ${path}`).toBeTruthy();
  return res.json();
}

export async function apiPost(request, correo, path, data, contrasena) {
  const res = await request.post(`${API}${path}`, { headers: await authHeaders(request, correo, contrasena), data });
  return { status: res.status(), body: await res.json().catch(() => null) };
}

/** NIF válido aleatorio (8 cifras + letra de control). */
export function randomNif() {
  const number = 10000000 + Math.floor(Math.random() * 89999999);
  return `${number}${'TRWAGMYFPDXBNJZSQVHLCKE'[number % 23]}`;
}

/** Fecha aleatoria del pasado reciente (para no chocar con mediciones de otras pruebas). */
export function randomPastDate() {
  const d = new Date(Date.now() - (30 + Math.floor(Math.random() * 300)) * 86400000);
  return d.toISOString().slice(0, 10);
}
