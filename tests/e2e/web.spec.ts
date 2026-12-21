import {test, expect} from '@playwright/test';

test.beforeEach(async ({page}) => {
  // Interfejs nie łączy się z usługami zewnętrznymi bez jawnego działania użytkownika.
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), route => route.abort());
  // Jedyne połączenie aplikacji po wejściu: zajęcie konta (jedna sesja, ADR-010).
  await page.route('https://api-test.verseon.app/rest/v1/rpc/session_*', route => route.fulfill({contentType: 'application/json', body: '{"ok":true}'}));
  // Aplikacja w przeglądarce wymaga zalogowania: syntetyczna sesja.
  await page.addInitScript(() => localStorage.setItem('verseon.session', JSON.stringify({access_token: 'at', refresh_token: 'rt', expires_at: 4102444800})));
});

test('interfejs startuje bez konta i bez usług', async ({page}) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/pl/app/');
  // Pasek aplikacji bez znaku i bez znaczka kanału w przeglądarce (uwaga właściciela 2026-12-18).
  await expect(page.getByTestId('app-topbar')).toBeVisible();
  await expect(page.getByTestId('app-topbar').locator('.brand')).toHaveCount(0);
  await expect(page.getByTestId('channel')).toHaveCount(0);
  // Bez gumowego przewijania i odświeżania pociągnięciem w aplikacji; strona dokumentów zostaje zwykła.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY)).toBe('none');
  // Chrome rysuje paski przez ::-webkit-scrollbar; scrollbar-color (dla Firefoksa) by je wyłączył.
  expect(await page.evaluate(() => getComputedStyle(document.body).scrollbarColor)).toBe('auto');
  await page.goto('/pl/');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).overscrollBehaviorY)).toBe('auto');
  expect(errors).toEqual([]);
});

test('kolumna „Wyjścia”: cztery karty mieszczą się w kolumnie, piąta po przewinięciu (ADR-016)', async ({page}) => {
  await page.setViewportSize({width: 1366, height: 768});
  await page.goto('/pl/app/');
  const list = page.getByTestId('output-list');
  const cards = list.locator('.output-card');
  await expect(cards).toHaveCount(5);
  const box = (await list.boundingBox())!;
  for (let i = 0; i < 4; i++) {
    const c = (await cards.nth(i).boundingBox())!;
    expect(c.y + c.height).toBeLessThanOrEqual(box.y + box.height + 1);
  }
  await expect(page.getByTestId('output-o-main').getByTestId('output-state')).toHaveText('Sprzężone');
  await expect(page.getByTestId('output-o-foyer').getByTestId('output-state')).toHaveText('Rozłączone');
  await cards.nth(4).scrollIntoViewIfNeeded();
  await expect(cards.nth(4)).toBeInViewport();
  await expect(page.getByTestId('output-o-stream')).toHaveCount(0);
});

test('pokazuje pracę bez internetu', async ({page, context}) => {
  await page.goto('/pl/app/');
  // Część aplikacji pobiera się osobno (ADR-015): offline dopiero po jej pokazaniu.
  await expect(page.getByTestId('network')).toHaveText('Połączono');
  await context.setOffline(true);
  await expect(page.getByTestId('network')).toHaveText('Praca bez internetu');
  await context.setOffline(false);
  await expect(page.getByTestId('network')).toHaveText('Połączono');
});

test.describe('dotyk (tablet)', () => {
  test.use({hasTouch: true, viewport: {width: 1180, height: 820}});
  test('napisy interfejsu bez zaznaczania przytrzymaniem, pola bez powiększania iPhone’a (ADR-009)', async ({page}) => {
    await page.goto('/pl/app/');
    await expect(page.getByTestId('app-topbar')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-input', 'touch');
    expect(await page.evaluate(() => getComputedStyle(document.body).userSelect)).toBe('none');
    // Pole wpisane w interfejs: zaznaczanie działa, tekst co najmniej 16 px.
    const probe = await page.evaluate(() => {
      const i = document.createElement('input');
      i.className = 'inp sm';
      document.querySelector('.ws-grid')!.append(i);
      const cs = getComputedStyle(i);
      return {select: cs.userSelect, size: parseFloat(cs.fontSize)};
    });
    expect(probe.select).toBe('text');
    expect(probe.size).toBeGreaterThanOrEqual(16);
  });
});
