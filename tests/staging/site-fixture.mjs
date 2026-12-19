import {test as base} from '@playwright/test';
import {configured} from './lib.mjs';

const staging = 'https://test.verseon.app';
export const local = !process.env.VERSEON_STAGING_REQUIRED && !configured;
export const access = local ? {} : {
  'CF-Access-Client-Id': process.env.CI_ACCESS_ID,
  'CF-Access-Client-Secret': process.env.CI_ACCESS_SECRET,
};
export const site = local ? 'http://127.0.0.1:4173' : staging;
export const test = base.extend({
  baseURL: site,
  page: async ({page}, use) => {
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
    try {
      await use(page);
    } finally {
      // Domknij prefetch i ikony przed zwolnieniem kontekstu.
      await page.unrouteAll({behavior: 'wait'});
    }
  },
});

export const open = 'Przejdź do aplikacji';
export const login = 'Nazwa użytkownika lub e-mail';
