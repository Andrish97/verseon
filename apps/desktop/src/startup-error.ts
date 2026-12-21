import {BrowserWindow, dialog, nativeTheme} from 'electron';

/**
 * Okno błędu startu (ADR-009): własne małe okno w stylu VerseOn zamiast systemowego okienka. Strona jest w tym
 * pliku (bez paczki interfejsu, bez skryptów), bo przy takim błędzie interfejs mógł się nie uruchomić. Przyciski to
 * odnośniki #retry, #folder i #close (strona z protokołu app://): proces główny czyta je z nawigacji i nigdzie nie przechodzi. Natywne okienko zostaje
 * tylko wtedy, gdy nie da się otworzyć nawet tego okna. Na macOS zamiast okna jest okienko systemu (decyzja
 * właściciela 2026-12-21: systemowe krótkie pytania tylko na Macu).
 */
export type StartupChoice = 'retry' | 'folder' | 'close';

const TEXTS = {
  pl: {title: 'Nie można uruchomić VerseOn', body: 'Aplikacja nie może otworzyć swoich danych na tym komputerze. Sprawdź, czy dysk jest dostępny i czy jest na nim wolne miejsce, a potem spróbuj ponownie.', details: 'Szczegóły', retry: 'Spróbuj ponownie', folder: 'Pokaż folder danych', close: 'Zamknij'},
  en: {title: 'VerseOn can’t start', body: 'The app can’t open its data on this computer. Check that the disk is available and has free space, then try again.', details: 'Details', retry: 'Try again', folder: 'Show data folder', close: 'Close'},
  uk: {title: 'Не вдається запустити VerseOn', body: 'Застосунок не може відкрити свої дані на цьому комп’ютері. Перевірте, чи доступний диск і чи є на ньому вільне місце, а потім спробуйте ще раз.', details: 'Подробиці', retry: 'Спробувати ще раз', folder: 'Показати папку даних', close: 'Закрити'},
} as const;
export type StartupLang = keyof typeof TEXTS;

export const startupLang = (locale: string): StartupLang => {
  const l = locale.toLowerCase().slice(0, 2);
  return l === 'pl' || l === 'uk' ? l : 'en';
};

const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Adres strony okna w protokole app:// (adres data: nie pozwala na przejścia odnośnikami). */
export const STARTUP_ERROR_URL = 'app://verseon/__startup-error';
let currentPage: string | null = null;
/** Odpowiedź protokołu app:// dla strony okna błędu; null dla innych adresów. */
export function startupErrorResponse(url: string): Response | null {
  if (!currentPage || url.split('#')[0] !== STARTUP_ERROR_URL) return null;
  return new Response(currentPage, {headers: {'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff'}});
}

/** Strona okna: barwy z tokenów motywu (ciemny i jasny wg systemu), bez skryptów (CSP). */
export function startupErrorHtml(lang: StartupLang, detail: string): string {
  const t = TEXTS[lang];
  return `<!DOCTYPE html><html lang="${lang}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>VerseOn</title><style>
:root{color-scheme:dark light;--bg:#050914;--card:#0d1424;--text:#fff;--muted:#a9b3c7;--line:rgba(255,255,255,.12);--accent:#e9c46a;--btn:rgba(255,255,255,.08)}
@media (prefers-color-scheme:light){:root{--bg:#f3f0e8;--card:#fff;--text:#161b28;--muted:#5b6373;--line:rgba(22,27,40,.14);--accent:#7a5a00;--btn:rgba(22,27,40,.05)}}
*{box-sizing:border-box}html,body{margin:0;height:100%;overscroll-behavior:none}
body{background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif;display:flex;flex-direction:column;padding:28px 28px 22px;-webkit-user-select:none;user-select:none}
.brand{color:var(--accent);font-size:20px;font-weight:800;letter-spacing:-.01em}.brand span{font-weight:400}
h1{font-size:17px;margin:18px 0 6px}p{margin:0;color:var(--muted)}
details{margin-top:14px;color:var(--muted);font-size:12px}summary{cursor:pointer}
code{display:block;margin-top:6px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);white-space:pre-wrap;word-break:break-word;-webkit-user-select:text;user-select:text}
.row{margin-top:auto;padding-top:18px;display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
a{display:inline-flex;align-items:center;padding:9px 12px;border:1px solid var(--line);border-radius:10px;background:var(--btn);color:var(--text);font-weight:800;font-size:13px;text-decoration:none}
a:hover{filter:brightness(1.1)}a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
a.gold{color:var(--accent);border-color:color-mix(in srgb,var(--accent) 45%,transparent)}a.first{margin-right:auto}
</style></head><body>
<div class="brand">Verse<span>On</span></div>
<h1>${esc(t.title)}</h1><p>${esc(t.body)}</p>
<details><summary>${esc(t.details)}</summary><code>${esc(detail)}</code></details>
<div class="row"><a class="first" href="#folder">${esc(t.folder)}</a><a href="#close">${esc(t.close)}</a><a class="gold" href="#retry" autofocus>${esc(t.retry)}</a></div>
</body></html>`;
}

/**
 * Pokazuje okno i czeka na wybór: „Spróbuj ponownie” albo „Zamknij” (także X okna). „Pokaż folder danych” woła
 * onFolder i zostawia okno. Gdy okna nie da się otworzyć: systemowe okienko i „close”.
 */
export function askStartupError(lang: StartupLang, detail: string, onFolder: () => void): Promise<'retry' | 'close'> {
  const t = TEXTS[lang];
  currentPage = startupErrorHtml(lang, detail);
  const page = STARTUP_ERROR_URL;
  // macOS: okienko systemu (decyzja właściciela 2026-12-21); „Pokaż folder” wraca do tego samego pytania.
  if (process.platform === 'darwin') {
    return (async () => {
      for (;;) {
        const {response} = await dialog.showMessageBox({type: 'error', message: t.title, detail: `${t.body}\n\n${detail}`,
          buttons: [t.retry, t.close, t.folder], defaultId: 0, cancelId: 1, noLink: true});
        if (response === 2) { onFolder(); continue; }
        return response === 0 ? 'retry' : 'close';
      }
    })();
  }
  return new Promise(resolve => {
    let done = false;
    let win: BrowserWindow | null = null;
    const finish = (c: 'retry' | 'close') => {
      if (done) return;
      done = true;
      if (win && !win.isDestroyed()) win.destroy();
      resolve(c);
    };
    const fallback = () => {
      if (done) return;
      dialog.showErrorBox('VerseOn', `${t.title}\n\n${t.body}\n\n${detail}`);
      finish('close');
    };
    try {
      win = new BrowserWindow({
        width: 480, height: 300, resizable: false, minimizable: false, maximizable: false, fullscreenable: false,
        title: 'VerseOn', show: false, autoHideMenuBar: true,
        backgroundColor: nativeTheme.shouldUseDarkColors ? '#050914' : '#f3f0e8',
        webPreferences: {sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, spellcheck: false},
      });
    } catch { fallback(); return; }
    const w = win;
    w.setMenu(null);
    const timer = setTimeout(() => { if (!w.isVisible()) fallback(); }, 5000);
    w.once('ready-to-show', () => { clearTimeout(timer); w.show(); });
    w.webContents.on('did-fail-load', () => { clearTimeout(timer); fallback(); });
    // Przycisk to odnośnik #wybór: wybór czytamy z nawigacji (w obrębie strony albo próby przejścia) i nigdzie nie przechodzimy.
    const choose = (url: string) => {
      const choice = url.includes('#') ? url.slice(url.lastIndexOf('#') + 1) : '';
      if (choice === 'retry' || choice === 'close') finish(choice);
      else if (choice === 'folder') { onFolder(); void w.loadURL(page).catch(() => undefined); }
    };
    w.webContents.on('will-navigate', (e, url) => { e.preventDefault(); choose(url); });
    w.webContents.on('did-navigate-in-page', (_e, url) => choose(url));
    w.on('closed', () => finish('close'));
    void w.loadURL(page).catch(() => undefined);
  });
}

/** Sprawdza okienko z interfejsu (dane niezaufane): rodzaj, krótkie napisy. */
export function parseMessageBox(v: unknown): {kind: 'confirm' | 'alert'; title: string; text?: string; ok: string; cancel?: string; danger?: boolean} | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  const str = (x: unknown, max: number) => typeof x === 'string' && x.length > 0 && x.length <= max;
  if ((r.kind !== 'confirm' && r.kind !== 'alert') || !str(r.title, 200) || !str(r.ok, 40)) return null;
  if (r.text !== undefined && !str(r.text, 2000)) return null;
  if (r.kind === 'confirm' && !str(r.cancel, 40)) return null;
  return {kind: r.kind, title: r.title as string, text: r.text as string | undefined, ok: r.ok as string,
    cancel: r.kind === 'confirm' ? r.cancel as string : undefined, danger: r.danger === true};
}
