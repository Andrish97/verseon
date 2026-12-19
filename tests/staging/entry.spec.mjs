import {expect, test} from '@playwright/test';
import {configured} from './lib.mjs';

const staging = 'https://test.verseon.app';
const local = !process.env.VERSEON_STAGING_REQUIRED && !configured;
const access = local ? {} : {
  'CF-Access-Client-Id': process.env.CI_ACCESS_ID,
  'CF-Access-Client-Secret': process.env.CI_ACCESS_SECRET,
};
const site = local ? 'http://127.0.0.1:4173' : staging;
test.use({baseURL: site, extraHTTPHeaders: {}});
test.beforeEach(async ({page}) => {
  if (local) {
    await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), route => route.abort());
    const {connectLocal} = await import('../e2e/connect-local.ts');
    await connectLocal(page);
  }
  // Tylko własna domena. Turnstile ani cel przekierowania nie mogą dostać nagłówków Access.
  await page.route(url => url.origin === site && !url.pathname.startsWith('/assets/'), async route => {
    const response = await route.fetch({maxRedirects: 0, headers: access});
    await route.fulfill({response});
  });
});

// Prefetch i ikony mogą jeszcze czekać na odpowiedź przy końcu testu.
// Najpierw domknij rozpoczęte przechwycenia, dopiero potem zwolnij kontekst.
test.afterEach(async ({page}) => {
  await page.unrouteAll({behavior: 'wait'});
});

const open = 'Przejdź do aplikacji';
const login = 'Nazwa użytkownika lub e-mail';
test.describe('telefon', () => {
  test.use({isMobile: true, hasTouch: true, contextOptions: {screen: {width: 375, height: 812}}, viewport: {width: 375, height: 812}});
  test('kod pilota i link ekranu po anulowaniu i odświeżeniu', async ({page}) => {
    await page.goto('/pl/');
    await page.getByRole('link', {name: 'Podłącz urządzenie'}).tap();
    const code = page.getByLabel('Kod z aplikacji');
    const submit = page.getByRole('button', {name: 'Podłącz', exact: true});
    await code.fill('12');
    await submit.tap();
    await expect(page.getByText('Wpisz 6 cyfr kodu.')).toBeVisible();
    await code.fill('222222');
    await submit.tap();
    const pilot = page.getByRole('dialog', {name: 'Pilot'});
    await expect(pilot).toContainText('Demo · Pilot');
    await pilot.getByRole('button', {name: 'Anuluj'}).tap();
    await expect(pilot).toHaveCount(0);
    await expect(code).toHaveValue('222222');
    await submit.tap();
    await pilot.getByRole('button', {name: 'Podłącz'}).tap();
    await expect(page.getByRole('heading', {name: 'Połączono: Pilot'})).toBeVisible();
    await page.getByRole('button', {name: 'Podłącz inne urządzenie'}).tap();
    await expect(code).toHaveValue('');
    await page.goto('/pl/connect/?k=111111');
    const screen = page.getByRole('dialog', {name: 'Ekran'});
    await expect(screen).toContainText('Demo · Wyjście 1');
    await expect(page).toHaveURL(/\/pl\/connect\/$/);
    await page.reload();
    await expect(code).toHaveValue('');
    await expect(screen).toHaveCount(0);
  });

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

test('dokumenty zachowują rozdział po odświeżeniu i pozwalają wrócić na początek', async ({page}) => {
  await page.goto('/pl/');
  await page.getByRole('link', {name: 'Instrukcja', exact: true}).click();
  await expect(page.getByRole('heading', {name: '1. Pierwsze kroki'})).toBeVisible();
  await page.getByText('Prywatność', {exact: true}).click();
  await page.getByRole('button', {name: '2. Administrator danych', exact: true}).click();
  await page.reload();
  await expect(page.getByRole('heading', {name: '2. Administrator danych'})).toBeVisible();
  await page.getByRole('button', {name: /Następny.*Zakres danych/}).click();
  await expect(page.getByRole('heading', {name: '3. Zakres danych'})).toBeVisible();
  await page.getByText('Regulamin', {exact: true}).click();
  await expect(page.getByRole('heading', {name: '1. Postanowienia ogólne'})).toBeVisible();
  await page.getByText('Strona główna', {exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Prezentacje podczas nabożeństw'})).toBeVisible();
});

test('dawny i nieznany adres oraz Wstecz', async ({page}) => {
  // Playwright wywołuje route tylko dla pierwszego adresu w łańcuchu przekierowań.
  // Odczytujemy odpowiedź bez podążania za nią. Przeglądarka otwiera wyłącznie sprawdzony cel.
  const redirect = await page.request.get('/polityka-prywatnosci', {
    maxRedirects: 0, headers: {...access, 'Accept-Language': 'pl-PL,pl;q=0.9'},
  });
  expect(redirect.status()).toBe(302);
  const target = redirect.headers().location;
  expect(target).toBe('/pl/privacy/');
  await page.goto(target);
  await expect(page.getByRole('heading', {name: '1. Informacje ogólne'})).toBeVisible();
  await page.goto('/pl/nieznany-adres/');
  await expect(page.getByRole('heading', {name: 'Strona nie istnieje'})).toBeVisible();
  await page.getByRole('main').getByRole('link', {name: 'Strona główna'}).click();
  await expect(page.getByRole('heading', {name: 'Prezentacje podczas nabożeństw'})).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', {name: 'Strona nie istnieje'})).toBeVisible();
});
