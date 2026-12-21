import {app, BrowserWindow, dialog, ipcMain, Menu, nativeTheme, net, protocol, screen, session, shell} from 'electron';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {channelConfig, TOOL_WINDOWS, type DisplayInfo, type Plan, type ToolWindow} from '@verseon/core';
import {attachCaptcha, captchaReady, passwordLogin, placeCaptcha} from './auth/captcha';
import {contentType, resolveAppPath} from './protocol';
import {Workspace} from './data/workspace';
import {cleanupAssets} from './data/assets';
import {SqlitePlanRepository} from './data/plans';
import {LanHost} from './lan/host';
import {menuTemplate, parseAppMenu, startTemplate} from './menu';
import {askStartupError, parseMessageBox, startupErrorResponse, startupLang} from './startup-error';

const config = channelConfig(__VERSEON_CHANNEL__);
const APP_ORIGIN = 'app://verseon';

// Osobne dane dla kanału testowego i stabilnego. Testy automatyczne podają własny katalog.
app.setName(config.productName);
app.setPath('userData', process.env.VERSEON_USER_DATA || join(app.getPath('appData'), config.productName));

protocol.registerSchemesAsPrivileged([
  {scheme: 'app', privileges: {standard: true, secure: true, supportFetchAPI: true, corsEnabled: false}},
]);

if (!app.requestSingleInstanceLock()) app.quit();

function listDisplays(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().map(d => ({
    id: d.id,
    label: d.label,
    primary: d.id === primary,
    bounds: d.bounds,
    scaleFactor: d.scaleFactor,
  }));
}

// Testy automatyczne podstawiają stronę i API kanału tylko adresem lokalnym (atrapa CAPTCHA i funkcji logowania).
const local = (v: string | undefined) => (v && /^http:\/\/127\.0\.0\.1:\d{2,5}$/.test(v) ? v : null);
const siteUrl = local(process.env.VERSEON_TEST_SITE) ?? config.siteUrl;
const apiUrl = local(process.env.VERSEON_TEST_API) ?? config.apiUrl;

/** Barwy okna z tokenów motywu (--bg, --text): tło przed pierwszą klatką i nakładka przycisków okna. */
const WINDOW_COLORS = {dark: {bg: '#050914', fg: '#e8edf7'}, light: {bg: '#f3f0e8', fg: '#161b28'}} as const;
type WindowTheme = keyof typeof WINDOW_COLORS;
/** Ostatni motyw zgłoszony przez interfejs; nowe okna startują w nim. Przed pierwszym zgłoszeniem: motyw systemu. */
let windowTheme: WindowTheme | null = null;
const currentColors = () => WINDOW_COLORS[windowTheme ?? (nativeTheme.shouldUseDarkColors ? 'dark' : 'light')];

/** Pasek aplikacji jest paskiem tytułu okna (ADR-009, ADR-014): macOS przyciski w lewym rogu, Windows i Linux nakładka systemowa. */
const titleBar = () => (process.platform === 'darwin'
  ? {titleBarStyle: 'hiddenInset' as const}
  : {titleBarStyle: 'hidden' as const, titleBarOverlay: {color: currentColors().bg, symbolColor: currentColors().fg, height: 40}});
const webPreferences = () => ({
  preload: join(__dirname, 'preload.cjs'),
  contextIsolation: true,
  sandbox: true,
  nodeIntegration: false,
  webSecurity: true,
  // Pisownia (ADR-009) tylko w polach z atrybutem spellcheck (długie teksty); interfejs wyłącza ją w <html>.
  spellcheck: true,
});

let mainWindow: BrowserWindow | null = null;
/** Start po otwarciu danych; wcześniej (okno błędu startu) zamknięcie okien nie kończy aplikacji. */
let started = false;
function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 980,
    minHeight: 580,
    backgroundColor: currentColors().bg,
    title: config.productName,
    ...titleBar(),
    show: false,
    webPreferences: webPreferences(),
  });
  mainWindow = win;
  win.on('closed', () => { if (mainWindow === win) mainWindow = null; });
  win.once('ready-to-show', () => win.show());
  void win.loadURL(`${APP_ORIGIN}/index.html`);
  return win;
}

/** Ustawienia, dokumenty (instrukcja z polityką i regulaminem) i kontakt jako natywne okna nad głównym (jedno okno na rodzaj). Ta sama paczka, widok #/okno/<rodzaj>. */
const toolWindows = new Map<ToolWindow, BrowserWindow>();
function openToolWindow(kind: ToolWindow, lang: string) {
  const open = toolWindows.get(kind);
  if (open && !open.isDestroyed()) { open.focus(); return; }
  const win = new BrowserWindow({
    parent: mainWindow ?? undefined,
    // Logowanie (ADR-018): małe okno z formularzem i widokiem CAPTCHA pod nim.
    width: kind === 'manual' ? 1040 : kind === 'login' ? 420 : 640,
    height: kind === 'manual' ? 720 : kind === 'contact' ? 540 : kind === 'login' ? 460 : 560,
    minWidth: kind === 'login' ? 380 : 480,
    minHeight: 400,
    backgroundColor: currentColors().bg,
    title: config.productName,
    ...titleBar(),
    show: false,
    webPreferences: webPreferences(),
  });
  toolWindows.set(kind, win);
  win.on('closed', () => toolWindows.delete(kind));
  win.once('ready-to-show', () => win.show());
  const l = ['pl', 'en', 'uk'].includes(lang) ? lang : 'pl';
  if (kind === 'login') attachCaptcha(win, siteUrl, l, nativeTheme.shouldUseDarkColors ? 'dark' : 'light');
  void win.loadURL(`${APP_ORIGIN}/index.html?lang=${l}#/okno/${kind}`);
}

app.on('web-contents-created', (_event, contents) => {
  // Menu kontekstowe rysuje interfejs; z systemu bierzemy tylko słowo i podpowiedzi pisowni w polu (ADR-009).
  contents.on('context-menu', (_e, p) => {
    if (!p.isEditable || !contents.getURL().startsWith(APP_ORIGIN + '/')) return;
    contents.send('spell:menu', {x: p.x, y: p.y, word: p.misspelledWord, suggestions: p.dictionarySuggestions.slice(0, 5)});
  });
  contents.on('will-navigate', (event, url) => {
    if (!url.startsWith(APP_ORIGIN + '/')) event.preventDefault();
  });
  contents.setWindowOpenHandler(({url}) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return {action: 'deny'};
  });
});

app.on('second-instance', () => {
  const [win] = BrowserWindow.getAllWindows();
  if (win) {
    if (win.isMinimized()) win.restore();
    win.focus();
  }
});

/** Lokalne dane przy starcie; przy błędzie pyta w oknie błędu startu, aż się uda albo użytkownik zamknie. */
async function openWorkspace(): Promise<Workspace | null> {
  const root = app.getPath('userData');
  for (;;) {
    try {
      return Workspace.open(root);
    } catch (e) {
      const choice = await askStartupError(startupLang(app.getLocale()), (e as Error).message, () => { void shell.openPath(root); });
      if (choice === 'close') return null;
    }
  }
}

void app.whenReady().then(async () => {
  // Lokalne dane (§16.1) w katalogu danych kanału: bez internetu i bez konta. Błąd bazy zatrzymuje start z komunikatem.
  // Paczka interfejsu w app:// (także strona okna błędu startu, więc przed otwarciem danych).
  const webRoot = join(__dirname, 'web');
  protocol.handle('app', async request => {
    const startupPage = startupErrorResponse(request.url);
    if (startupPage) return startupPage;
    const file = resolveAppPath(webRoot, request.url);
    if (!file) return new Response(null, {status: 404});
    const response = await net.fetch(pathToFileURL(file).href);
    if (!response.ok) return new Response(null, {status: 404});
    return new Response(response.body, {headers: {'Content-Type': contentType(file), 'X-Content-Type-Options': 'nosniff'}});
  });
  // Błąd: własne okno (ADR-009) z ponowieniem, folderem danych i zamknięciem.
  const workspace = await openWorkspace();
  if (!workspace) { app.exit(1); return; }
  // Magazyn plików (VO-029): resztki przerwanych importów znikają w tle, nie opóźniając startu.
  void cleanupAssets(workspace).catch(() => null);
  app.on('will-quit', () => workspace.close());
  ipcMain.handle('data:info', () => ({schemaVersion: workspace.schemaVersion()}));
  // Plany (ADR-019): dane z interfejsu są niezaufane, więc kształt sprawdza adapter (validatePlan) i więzy bazy.
  const plans = new SqlitePlanRepository(workspace);
  ipcMain.handle('plans:list', (_e, template: unknown) => plans.listPlans({template: template === true}));
  ipcMain.handle('plans:get', (_e, id: unknown) => plans.getPlan(String(id ?? '')));
  ipcMain.handle('plans:save', (_e, plan: unknown) => plans.savePlan(plan as Plan));
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  ipcMain.handle('displays:list', () => listDisplays());
  // Menu aplikacji (ADR-009): domyślne menu Electrona (przeładowanie, narzędzia dewelopera, angielskie napisy) znika;
  // właściwe podaje główne okno z rejestru akcji. Okna narzędziowe nie zmieniają menu.
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(startTemplate(mac).length ? Menu.buildFromTemplate(startTemplate(mac)) : null);
  // Motyw okna (ADR-009): przyciski okna i tło idą za motywem interfejsu, wybór użytkownika także za elementami systemu.
  ipcMain.on('theme:set', (e, pref: unknown, theme: unknown) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (!win || (theme !== 'dark' && theme !== 'light') || !['auto', 'dark', 'light'].includes(String(pref))) return;
    windowTheme = theme;
    nativeTheme.themeSource = pref === 'auto' ? 'system' : (pref as WindowTheme);
    const {bg, fg} = WINDOW_COLORS[theme];
    win.setBackgroundColor(bg);
    if (!mac) win.setTitleBarOverlay({color: bg, symbolColor: fg, height: 40});
  });
  // Pisownia (ADR-009): słowniki systemu (macOS, Windows). Linux pobrałby słowniki z sieci, więc tam pisownia jest wyłączona.
  session.defaultSession.setSpellCheckerEnabled(process.platform !== 'linux');
  if (process.platform === 'win32') {
    const langs = ['pl', 'en-US', 'uk'].filter(l => session.defaultSession.availableSpellCheckerLanguages.includes(l));
    if (langs.length) session.defaultSession.setSpellCheckerLanguages(langs);
  }
  // Krótkie pytania (useDialogs) na macOS jako arkusz systemu nad oknem; Windows i Linux zostają przy naszych.
  ipcMain.handle('dialog:message', async (e, input: unknown) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const r = parseMessageBox(input);
    if (!mac || !win || !r) throw new Error('Nieprawidłowe okienko');
    const buttons = r.kind === 'confirm' ? [r.ok, r.cancel ?? ''] : [r.ok];
    const {response} = await dialog.showMessageBox(win, {type: r.danger ? 'warning' : r.kind === 'confirm' ? 'question' : 'info',
      message: r.title, detail: r.text, buttons, defaultId: r.danger ? 1 : 0, cancelId: r.kind === 'confirm' ? 1 : 0, noLink: true});
    return response === 0;
  });
  ipcMain.on('edit:paste', e => e.sender.paste());
  ipcMain.on('spell:fix', (e, word: unknown) => { if (typeof word === 'string' && word.length <= 100) e.sender.replaceMisspelling(word); });
  ipcMain.on('spell:learn', (e, word: unknown) => {
    if (typeof word === 'string' && word.length <= 100 && !/\s/.test(word)) e.sender.session.addWordToSpellCheckerDictionary(word);
  });
  ipcMain.handle('menu:set', (e, input: unknown) => {
    if (!mainWindow || e.sender !== mainWindow.webContents) return;
    const menu = parseAppMenu(input);
    if (!menu) throw new Error('Nieprawidłowe menu');
    Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate(menu, mac, id => mainWindow?.webContents.send('menu:action', id))));
  });
  ipcMain.handle('window:open', (_e, kind: unknown, lang: unknown) => {
    if (!(TOOL_WINDOWS as readonly string[]).includes(String(kind))) throw new Error('Nieznane okno');
    openToolWindow(kind as ToolWindow, String(lang || 'pl'));
  });
  ipcMain.handle('auth:login', (e, login: unknown, password: unknown) => passwordLogin(e.sender, apiUrl, login, password));
  ipcMain.handle('login:place', (e, rect: unknown) => placeCaptcha(e.sender, rect));
  ipcMain.handle('login:captcha-state', e => captchaReady(e.sender));
  // Serwer LAN (VO-031): tylko na jawne polecenie operatora; zamykany razem z aplikacją.
  const lan = new LanHost(process.env.VERSEON_TEST_LAN_HOST === '127.0.0.1' ? '127.0.0.1' : null);
  app.on('will-quit', () => { void lan.stop(); });
  ipcMain.handle('lan:status', () => lan.status());
  ipcMain.handle('lan:start', () => lan.start());
  ipcMain.handle('lan:stop', () => lan.stop());
  ipcMain.handle('lan:grant', (_e, label: unknown, scope: unknown, outputId: unknown) => lan.grant(label, scope, outputId));
  ipcMain.handle('lan:revoke', (_e, grantId: unknown) => lan.revoke(String(grantId ?? '')));
  ipcMain.handle('app:info', () => ({channel: config.channel, version: app.getVersion(), platform: process.platform}));
  started = true;
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  // Okno błędu startu zamyka się przed głównym: o końcu decyduje wtedy openWorkspace.
  if (process.platform !== 'darwin' && started) app.quit();
});
