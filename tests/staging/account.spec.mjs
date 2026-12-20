/* global document, window, location */
import {randomBytes} from 'node:crypto';
import {TURNSTILE_TEST_SITEKEY} from '../../packages/core/src/index.ts';
import {expect} from '@playwright/test';
import {API, CAPTCHA, ciEmail, configured, fn, password, SITE, siteLink, waitMail, deleteMails} from './lib.mjs';
import {access, local, login, open, site, test} from './site-fixture.mjs';

test.use({screenshot: 'off', trace: 'off', video: 'off'});

test('rejestracja, logowanie nazwą, reset hasła i powrót adresem', async ({page}) => {
  const username = 'ci_ui' + randomBytes(5).toString('hex');
  const email = ciEmail(username.replace('_', ''));
  const pass = password() + '9';
  if (local) {
    const {backend} = await import('../e2e/account-local.ts');
    await backend(page, {autoConfirm: true});
  } else {
    if (!configured || SITE !== site || API !== 'https://api-test.verseon.app') throw new Error('Wymagany staging i Access CI');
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
    const allowed = new Set(['signup', 'reset', username, email]);
    await page.route(API + '/functions/v1/auth/{signup,login,reset}', async route => {
      const req = route.request();
      if (req.method() !== 'POST' || req.headers().origin !== site) return route.abort();
      const body = req.postDataJSON();
      const action = req.url().split('/').pop();
      const own = action === 'signup' ? body.email === email && body.username === username
        : action === 'reset' ? body.login === email : [username, email].includes(body.login);
      if (!own || body.captcha_token !== CAPTCHA || !allowed.delete(action === 'login' ? body.login : action)) return route.abort();
      const result = await fn('/auth/' + action, body);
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
  const signIn = async (identifier, secret) => {
    await enter.click();
    await field(login).fill(identifier);
    await field('Hasło').fill(secret);
    await ready();
    await button('Zaloguj').click();
    await checkAndLeave();
  };
  await signIn(username, pass);

  await enter.click();
  await button('Nie pamiętam hasła').click();
  await field(login).fill(email);
  await ready();
  await button('Wyślij link').click();
  await expect(page.getByText(/Jeśli konto istnieje, link jest już w skrzynce/)).toBeVisible();

  let link = site + '/login/reset/?token_hash=' + 'a'.repeat(40) + '&type=recovery&lang=pl';
  if (!local) {
    const mail = await waitMail(email);
    try {
      expect(mail.subject).toContain('Reset hasła');
      expect(/ustaw nowe hasło/i.test(mail.html || mail.text)).toBe(true);
      const url = siteLink(mail, '/login/reset/');
      expect(url.searchParams.get('type')).toBe('recovery');
      link = url.href;
    } finally {
      await deleteMails([mail.id]);
    }
  }
  // Playwright obsługuje route tylko dla pierwszego adresu. Jak w próbie dawnego
  // adresu sprawdź przekierowanie językowe przed otwarciem celu za Access.
  const redirect = await page.request.get(link, {
    maxRedirects: 0, headers: {...access, 'Accept-Language': 'pl-PL'},
  });
  expect(redirect.status()).toBe(302);
  const target = new URL(redirect.headers().location, site);
  const source = new URL(link);
  source.pathname = '/pl/login/reset/';
  source.searchParams.delete('lang');
  // Porównuj wynik logiczny, żeby błąd nie drukował adresu z tokenem.
  expect(target.href === source.href).toBe(true);
  // Nie umieszczaj adresu z tokenem w diagnostyce goto.
  const follow = () => page.evaluate(href => location.assign(href), target.href);
  await follow();
  const next = password() + '9';
  await field('Nowe hasło').fill(next);
  await field('Powtórz hasło').fill(pass);
  await button('Zapisz hasło').click();
  await expect(page.getByText('Hasła się różnią.')).toBeVisible();
  await field('Powtórz hasło').fill(next);
  await button('Zapisz hasło').click();
  await expect(page.getByText('Hasło zmienione. Jesteś zalogowany.')).toBeVisible();
  await page.getByRole('link', {name: 'Przejdź do konta'}).click();
  await button('Wyloguj').click();
  await expect(enter).toBeVisible();
  await follow();
  await expect(page.getByText('Link do zmiany hasła wygasł albo został już użyty.')).toBeVisible();
  await expect(field('Nowe hasło')).toHaveCount(0);
  await page.goto('/pl/');
  await signIn(email, next);
});
