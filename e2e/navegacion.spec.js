import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { login } from './helpers';

// Qué ve cada perfil: su página de inicio, las de su menú y alguna que NO le corresponde.
const PROFILES = [
  {
    who: 'Administración técnica',
    correo: 'admin@arafit.test',
    pages: [['/admin', 'Administración técnica']],
    forbidden: '/escolares',
  },
  {
    who: 'Investigación',
    correo: 'investigacion@arafit.test',
    pages: [['/exportar', 'Exportar datos pseudonimizados']],
    forbidden: '/admin',
  },
  {
    who: 'Administración educativa',
    correo: 'educativa@arafit.test',
    pages: [['/territorial', 'Panel territorial']],
    forbidden: '/exportar',
  },
  {
    who: 'Dirección',
    correo: 'direccion1@arafit.test',
    pages: [
      ['/escolares', 'Escolares y docentes'],
      ['/informe', 'Informe individual'],
      ['/aula', 'Informe de aula'],
    ],
    forbidden: '/captura',
  },
  {
    who: 'Profesorado',
    correo: 'marta@arafit.test',
    pages: [
      ['/captura', 'Captura por grupo'],
      ['/ficha', 'Ficha individual'],
      ['/informe', 'Informe individual'],
      ['/aula', 'Informe de aula'],
    ],
    forbidden: '/escolares',
  },
  {
    who: 'Familia',
    correo: 'familia@arafit.test',
    pages: [['/informe', 'Mi informe']],
    forbidden: '/aula',
  },
];

/** Recoge errores de JavaScript, de consola y respuestas 5xx mientras se usa la página. */
function watchErrors(page) {
  const problems = [];
  page.on('pageerror', (e) => problems.push(`JS: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && problems.push(`consola: ${m.text()}`));
  page.on('response', (r) => r.status() >= 500 && problems.push(`HTTP ${r.status()} ${r.url()}`));
  return problems;
}

async function axeViolations(page) {
  // Espera a que acaben las animaciones de entrada: a mitad de animación el texto aún es semitransparente.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Number.POSITIVE_INFINITY)
        .map((a) => a.finished.catch(() => null)),
    ),
  );
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${v.id} (${v.impact}): ${v.help} → ${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 3)
          .join(' | ')}`,
    );
}

for (const profile of PROFILES) {
  test.describe(`Perfil ${profile.who}`, () => {
    test('entra en su inicio, recorre su menú sin errores y es accesible', async ({ page }) => {
      const problems = watchErrors(page);
      await login(page, profile.correo);
      const [home, homeTitle] = profile.pages[0];
      await expect(page).toHaveURL(new RegExp(`${home}$`));
      await expect(page.getByRole('heading', { name: homeTitle, level: 1 })).toBeVisible();

      const nav = page.getByRole('navigation', { name: 'Principal' });
      for (const [path] of profile.pages) await expect(nav.locator(`a[href="${path}"]`)).toBeVisible();
      await expect(nav.getByRole('link')).toHaveCount(profile.pages.length);

      for (const [path, title] of profile.pages) {
        await nav.locator(`a[href="${path}"]`).click();
        await expect(page.getByRole('heading', { name: title, level: 1 })).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(await axeViolations(page), `accesibilidad en ${path}`).toEqual([]);
      }
      expect(problems).toEqual([]);
    });

    test('no puede abrir páginas de otros perfiles y recargar mantiene la sesión', async ({ page }) => {
      await login(page, profile.correo);
      const [home] = profile.pages[0];
      await page.goto(profile.forbidden);
      await expect(page).toHaveURL(new RegExp(`${home}$`));
      const [last, lastTitle] = profile.pages.at(-1);
      await page.goto(last);
      await page.reload();
      await expect(page.getByRole('heading', { name: lastTitle, level: 1 })).toBeVisible();
    });
  });
}

test.describe('Sin sesión', () => {
  test('las páginas internas llevan al acceso y las de acceso son accesibles', async ({ page }) => {
    const problems = watchErrors(page);
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Acceso' })).toBeVisible();
    expect(await axeViolations(page), 'accesibilidad en acceso').toEqual([]);
    for (const [path, title] of [
      ['/recuperar', 'Recuperar la contraseña'],
      ['/registro', 'Crear cuenta de familia'],
    ]) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      expect(await axeViolations(page), `accesibilidad en ${path}`).toEqual([]);
    }
    expect(problems).toEqual([]);
  });

  test('la API rechaza peticiones sin sesión y con un token falso', async ({ request }) => {
    expect((await request.get('/api/escolares')).status()).toBe(401);
    expect((await request.get('/api/escolares', { headers: { Authorization: 'Bearer falso.token' } })).status()).toBe(401);
  });
});
