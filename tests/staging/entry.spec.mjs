import {expect, test} from '@playwright/test';
import {configured} from './lib.mjs';

const staging = 'https://test.verseon.app';
const local = !process.env.VERSEON_STAGING_REQUIRED && !configured;
test.use({baseURL: local ? 'http://127.0.0.1:4173' : staging, extraHTTPHeaders: {}});
test.beforeEach(async ({page}) => {
  if (local) return;
  // Tylko własna domena. Turnstile ani cel przekierowania nie mogą dostać nagłówków Access.
  await page.route(url => url.origin === staging, async route => {
    const response = await route.fetch({maxRedirects: 0, headers: {
      'CF-Access-Client-Id': process.env.CI_ACCESS_ID,
      'CF-Access-Client-Secret': process.env.CI_ACCESS_SECRET,
    }});
    await route.fulfill({response});
  });
});

const open = 'Przejdź do aplikacji';
const login = 'Nazwa użytkownika lub e-mail';
test.describe('telefon', () => {
  test.use({isMobile: true, hasTouch: true, contextOptions: {screen: {width: 375, height: 812}}, viewport: {width: 375, height: 812}});
  test('motyw, zmiana języka i Podłącz bez logowania', async ({page}) => {
    await page.goto('/pl/');
    await page.getByRole('button', {name: /^Motyw/}).tap();
    await page.getByRole('option', {name: 'Ciemny'}).tap();
    await expect(page.getByRole('button', {name: 'Motyw: Ciemny'})).toBeVisible();
    await expect(page.getByRole('link', {name: open})).toHaveCount(0);
    await page.getByRole('button', {name: /^Język/}).tap();
    await page.getByRole('option', {name: 'Українська'}).tap();
    await expect(page).toHaveURL(/\/uk\/$/);
    await page.reload();
    await page.getByRole('link', {name: 'Підключити пристрій'}).tap();
    await expect(page.getByRole('heading', {name: 'Підключити пристрій'})).toBeVisible();
    for (const address of ['/pl/login/', '/pl/app/']) {
      await page.goto(address);
      await expect(page.getByText('Niedostępne na telefonie', {exact: true})).toBeVisible();
      await expect(page.getByLabel(login)).toHaveCount(0);
    }
  });
});

test.use({contextOptions: {screen: {width: 1440, height: 900}}});
test('wąskie okno komputera po poszerzeniu wraca do logowania', async ({page}) => {
  await page.goto('/pl/');
  await page.getByRole('link', {name: open}).click();
  await expect(page.getByLabel(login)).toBeVisible();
  await page.setViewportSize({width: 420, height: 980});
  await expect(page.getByText('Za wąskie okno', {exact: true})).toBeVisible();
  await page.setViewportSize({width: 1100, height: 980});
  await expect(page.getByLabel(login)).toBeVisible();
});

for (const [platform, userAgent] of [
  ['iPad', 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'],
  ['Android', 'Mozilla/5.0 (Linux; Android 15; Tablet) AppleWebKit/537.36 Chrome/133.0.0.0 Safari/537.36'],
]) {
  test.describe(platform, () => {
    test.use({userAgent, hasTouch: true, isMobile: true, contextOptions: {screen: {width: 820, height: 1180}}, viewport: {width: 820, height: 1180}});
    test('wejście do aplikacji i wpisanie nazwy w pionie', async ({page}) => {
      await page.goto('/pl/');
      await page.getByRole('link', {name: open}).tap();
      const field = page.getByLabel(login);
      await field.fill('Jan');
      await expect(field).toHaveValue('Jan');
      await expect(page.getByRole('button', {name: 'Zaloguj', exact: true})).toBeVisible();
    });
  });
}
