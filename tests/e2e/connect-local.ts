import type {Page} from '@playwright/test';

// Tylko lokalnie. Na stagingu te same kody rozstrzyga funkcja serwera.
export async function connectLocal(page: Page) {
  let fails = 0;
  const demo: Record<string, {type: string; label: string}> = {'111111': {type: 'output', label: 'Demo · Wyjście 1'}, '222222': {type: 'remote', label: 'Demo · Pilot'}};
  await page.route(url => url.pathname === '/functions/v1/connect/resolve', async route => {
    const {code, captcha_token} = route.request().postDataJSON() as {code: string; captcha_token?: string};
    const reply = (status: number, body: unknown) => route.fulfill({status, contentType: 'application/json', body: JSON.stringify(body),
      headers: {'Access-Control-Allow-Origin': route.request().headers().origin ?? '*', 'Access-Control-Allow-Credentials': 'true'}});
    if (fails >= 10) return reply(429, {ok: false, error: 'rate_limited'});
    if (code === '999999' && !captcha_token) return reply(400, {ok: false, error: 'captcha_required'});
    const hit = demo[code];
    if (hit) return reply(200, {ok: true, ...hit, owner: 'demo', key: 'demo-' + code});
    fails++;
    return reply(404, {ok: false, error: 'not_found'});
  });
}
