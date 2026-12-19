/* global document, window, location */
import {randomBytes} from 'node:crypto';
import {TURNSTILE_TEST_SITEKEY} from '../../packages/core/src/index.ts';
import {expect} from '@playwright/test';
import {API, CAPTCHA, ciEmail, configured, fn, password} from './lib.mjs';
import {local, login, open, site, test} from './site-fixture.mjs';

test.use({screenshot: 'off', trace: 'off', video: 'off'});

test('rejestracja, wylogowanie i powrót nazwą oraz adresem', async ({page}) => {
  const username = 'ci_ui' + randomBytes(5).toString('hex');
  const email = ciEmail(username.replace('_', ''));
  const pass = password() + '9';
  if (local) {
    const {backend} = await import('../e2e/account-local.ts');
    await backend(page, {autoConfirm: true});
  } else {
    if (!configured || API !== 'https://api-test.verseon.app') throw new Error('Wymagany staging i Access CI');
    // Oficjalny klucz testowy tylko w tej karcie. Skrypt i widżet dostarcza Cloudflare.
    await page.addInitScript(key => {
      if (location.origin !== 'https://test.verseon.app') return;
      document.addEventListener('load', event => {
        if (!event.target?.src?.startsWith('https://challenges.cloudflare.com/turnstile/')) return;
        const widget = window.turnstile;
        const render = widget.render.bind(widget);
        widget.render = (element, options) => render(element, {...options, sitekey: key});
      }, true);
    }, TURNSTILE_TEST_SITEKEY);
    // Access pozostaje w procesie testu. Przekazujemy bez zmian tylko żądania własnego konta.
    const allowed = new Set(['signup', username, email]);
    await page.route(API + '/functions/v1/auth/{signup,login}', async route => {
      const req = route.request();
      if (req.method() !== 'POST' || req.headers().origin !== site) return route.abort();
      const body = req.postDataJSON();
      const signup = req.url().endsWith('/signup');
      const own = signup ? body.email === email && body.username === username : [username, email].includes(body.login);
      if (!own || body.captcha_token !== CAPTCHA || !allowed.delete(signup ? 'signup' : body.login)) return route.abort();
      const result = await fn(signup ? '/auth/signup' : '/auth/login', body);
      await route.fulfill({status: result.status, json: result.json,
        headers: {'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Credentials': 'true'}});
    });
  }
  const button = name => page.getByRole('button', {name, exact: true});
  const field = name => page.getByLabel(name, {exact: true});
  const enter = page.getByRole('link', {name: open});
  const ready = async () => {
    if (!local) await expect(page.locator('input[name="cf-turnstile-response"]')).toHaveValue(/.+/, {timeout: 30000});
  };
  const checkAndLeave = async () => {
    await button('Ustawienia').click();
    await page.getByRole('link', {name: 'Konto', exact: true}).click();
    await expect(page.getByText('Zalogowano jako ' + username, {exact: true})).toBeVisible();
    await expect(page.getByText(email, {exact: true})).toBeVisible();
    await button('Wyloguj').click();
    await expect(enter).toBeVisible();
  };
  await page.goto('/pl/');
  await enter.click();
  await button('Załóż konto').click();
  await field('Adres e-mail').fill(email);
  await field('Nazwa użytkownika').fill(username);
  await field('Hasło').fill(pass);
  await field('Powtórz hasło').fill(pass + 'x');
  await button('Załóż konto').click();
  await expect(page.getByText('Hasła się różnią.')).toBeVisible();
  await field('Powtórz hasło').fill(pass);
  await ready();
  await button('Załóż konto').click();
  await checkAndLeave();
  for (const identifier of [username, email]) {
    await enter.click();
    await field(login).fill(identifier);
    await field('Hasło').fill(pass);
    await ready();
    await button('Zaloguj').click();
    await checkAndLeave();
  }
});
