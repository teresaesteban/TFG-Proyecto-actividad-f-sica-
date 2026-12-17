import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { login } from './helpers';

async function downloadText(page, buttonName) {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: buttonName }).click()]);
  return { name: download.suggestedFilename(), text: fs.readFileSync(await download.path(), 'utf8') };
}

test.describe('Exportar datos (Investigación)', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'investigacion@arafit.test');
    await expect(page.getByRole('heading', { name: 'Exportar datos pseudonimizados' })).toBeVisible();
  });

  test('descarga un CSV con datos y sin NIF ni nombre', async ({ page }) => {
    const status = page.getByRole('status').filter({ hasText: 'registros se exportarán' });
    await expect(status).not.toContainText('—');
    const filas = Number((await status.locator('strong').textContent()).trim());
    expect(filas).toBeGreaterThan(0);

    const { name, text } = await downloadText(page, 'Descargar CSV');
    expect(name).toMatch(/\.csv$/);
    const lines = text.replace(/^﻿/, '').trim().split(/\r?\n/);
    expect(lines).toHaveLength(filas + 1);
    expect(lines[0]).toMatch(/idI/);
    expect(lines[0]).not.toMatch(/nif|nombre/i);
  });

  test('descarga JSON', async ({ page }) => {
    await page.getByLabel('Formato').selectOption('json');
    const { name, text } = await downloadText(page, 'Descargar JSON');
    expect(name).toMatch(/\.json$/);
    const rows = JSON.parse(text);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows[0]).not.toHaveProperty('nif');
  });

  test('CSV para Excel: punto y coma y marca UTF-8 (BOM)', async ({ page }) => {
    await page.getByLabel('Formato').selectOption('excel');
    const { name, text } = await downloadText(page, 'Descargar CSV para Excel');
    expect(name).toBe('arafit-export-excel.csv');
    expect(text.charCodeAt(0)).toBe(0xfeff);
    expect(text.split('\r\n')[0].split(';')).toHaveLength(10);
  });

  test('curso mal escrito: aviso y no deja descargar', async ({ page }) => {
    await page.getByLabel('Curso escolar').fill('2026/27');
    await expect(page.getByText('Escribe el curso como 2026-2027')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Descargar CSV' })).toBeDisabled();
  });

  test('filtrar por una prueba cambia el recuento', async ({ page }) => {
    const status = page.getByRole('status').filter({ hasText: 'registros se exportarán' });
    await expect(status).not.toContainText('—');
    const total = Number(await status.locator('strong').textContent());
    await page
      .getByRole('group', { name: /Pruebas/ })
      .getByRole('checkbox')
      .first()
      .check();
    await expect(async () => {
      expect(Number(await status.locator('strong').textContent())).toBeLessThan(total);
    }).toPass();
  });
});
