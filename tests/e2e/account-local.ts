// Strony kont na buildzie apps/web z atrapą API stagingu i Turnstile (bez sieci).
import {type Page, type Route} from '@playwright/test';

const API = 'https://api-test.verseon.app';
export const SESSION = {access_token: 'at', refresh_token: 'rt', expires_in: 3600, token_type: 'bearer'};
// Jak prawdziwy widżet: po reset() wydaje nowy token.
const TURNSTILE = `window.__ts = []; const opts = {};
window.turnstile = {
  render(el, o) { window.__ts.push({action: o.action, language: o.language, theme: o.theme, sitekey: o.sitekey}); const id = 'w' + window.__ts.length; opts[id] = o; setTimeout(() => o.callback('tok'), 10); return id; },
  reset(id) { setTimeout(() => opts[id] && opts[id].callback('tok'), 10); }, remove(id) { delete opts[id]; },
};`;

type Calls = {path: string; body: Record<string, unknown>}[];
export async function backend(page: Page, {busyElsewhere = false, autoConfirm = false} = {}) {
  const used = new Set<string>();
  const calls: Calls = [];
  const state = {password: 'Dobre-haslo-1', username: 'jan', email: 'jan@example.com', newEmail: null as string | null, busy: busyElsewhere};
  await page.route('https://challenges.cloudflare.com/**', r => r.fulfill({contentType: 'text/javascript', body: TURNSTILE}));
  await page.route(API + '/**', async (route: Route) => {
    const req = route.request();
    const url = new URL(req.url());
    const body = req.postData() ? JSON.parse(req.postData()!) : {};
    calls.push({path: url.pathname + url.search, body});
    const json = (data: unknown, status = 200) => route.fulfill({status, contentType: 'application/json', body: JSON.stringify(data)});
    switch (`${req.method()} ${url.pathname}`) {
      case 'POST /functions/v1/auth/login':
        if (body.captcha_token !== 'tok') return json({ok: false, error: 'captcha_required'}, 400);
        return body.password === state.password ? json({ok: true, session: SESSION}) : json({ok: false, error: 'invalid_credentials'}, 400);
      case 'POST /functions/v1/auth/signup':
        if (!autoConfirm) return json({ok: true, confirmed: false});
        state.username = body.username;
        state.email = body.email;
        state.password = body.password;
        return json({ok: true, confirmed: true, session: SESSION});
      case 'POST /functions/v1/auth/reset': return json({ok: true, sent: true});
      case 'POST /functions/v1/auth/reauth':
        return body.password === state.password ? json({ok: true, session: SESSION}) : json({ok: false, error: 'invalid_credentials'}, 400);
      case 'POST /functions/v1/delete-account': return json({ok: true});
      case 'POST /functions/v1/contact':
        if (body.captcha_token !== 'tok') return json({ok: false, error: 'captcha_required'}, 400);
        return json({ok: true, ticket_number: 'TICKET-2026-0007', confirmation: true});
      case 'POST /auth/v1/verify':
        if (!String(body.token_hash).startsWith('a') || used.has(body.token_hash)) return json({error_code: 'otp_expired'}, 403);
        if (body.type === 'recovery') used.add(body.token_hash);
        return json(SESSION);
      case 'POST /auth/v1/logout': return route.fulfill({status: 204});
      case 'GET /auth/v1/user': return json({id: 'u1', email: state.email, new_email: state.newEmail});
      case 'PUT /auth/v1/user':
        if (body.password) state.password = String(body.password);
        if (body.email) state.newEmail = String(body.email);
        return json({id: 'u1', email: state.email});
      case 'GET /rest/v1/profiles': return json([{username: state.username, email: state.email, language: 'pl'}]);
      case 'PATCH /rest/v1/profiles': return route.fulfill({status: 204});
      case 'POST /rest/v1/rpc/account_set_username': state.username = String(body.p_username); return json({ok: true, username: body.p_username});
      case 'POST /rest/v1/rpc/initiate_email_change_intent': return route.fulfill({status: 204});
      case 'POST /rest/v1/rpc/cancel_my_email_change': state.newEmail = null; return json(true);
      case 'POST /rest/v1/rpc/session_claim':
        if (state.busy && !body.p_takeover) return json({ok: false, error: 'session_active_elsewhere', client: 'desktop', device: 'VerseOn · Windows', since: '2026-12-16T10:00:00Z'});
        state.busy = false;
        return json({ok: true, took_over: !!body.p_takeover});
      case 'POST /rest/v1/rpc/session_heartbeat': return json({ok: true});
      case 'POST /rest/v1/rpc/session_release': return json(true);
      default: return json({error: 'not_found'}, 404);
    }
  });
  return calls;
}
