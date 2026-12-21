import {lazy, Suspense, useEffect, type ComponentType} from 'react';
import {DialogProvider, I18nProvider, ThemeProvider, ToastProvider, TooltipLayer, ContextMenuLayer, WindowGuard, useDeviceAttributes, useTheme, type NativeDialog, type SpellSource} from '@verseon/shared-ui';
import type {PageId} from '@verseon/core';
import {desktop} from './env';
import {signOut} from './account/api';
import {currentPage, sitePath} from './site/nav';
import {navigate, useLinkInterception, useLocationHref} from './site/router';

// Podział kodu (wydajność, jak w poprzednim projekcie): strony publiczne, konto i aplikacja to osobne części paczki.
// Wspólne moduły Vite pobiera równolegle (modulepreload), a po pokazaniu strony w tle pobieramy część,
// do której użytkownik najpewniej przejdzie: strona główna → logowanie → aplikacja.
const parts = {
  site: () => import('./site/Site'),
  connect: () => import('./connect/ConnectPage'),
  login: () => import('./account/LoginPage'),
  links: () => import('./account/LinkPages'),
  captcha: () => import('./account/DesktopCaptcha'),
  account: () => import('./account/AccountPage'),
  app: () => import('./workspace/AppPage'),
  workspace: () => import('./workspace/Workspace'),
};
const part = <M, K extends keyof M>(load: () => Promise<M>, name: K) =>
  lazy(async () => ({default: (await load())[name] as unknown as ComponentType}));
const HomePage = part(parts.site, 'HomePage');
const ManualPage = part(parts.site, 'ManualPage');
const PrivacyPage = part(parts.site, 'PrivacyPage');
const TermsPage = part(parts.site, 'TermsPage');
const NotFoundPage = part(parts.site, 'NotFoundPage');
const ConnectPage = part(parts.connect, 'ConnectPage');
const DesktopCaptchaPage = part(parts.captcha, 'DesktopCaptchaPage');
const LoginPage = part(parts.login, 'LoginPage');
const ConfirmPage = part(parts.links, 'ConfirmPage');
const ResetPage = part(parts.links, 'ResetPage');
const AccountPage = part(parts.account, 'AccountPage');
const AppPage = part(parts.app, 'AppPage');
const Workspace = part(parts.workspace, 'Workspace');
const ToolWindowPage = lazy(async () => {
  const {ToolWindowPage: Tool} = await parts.workspace();
  const kind = /^#\/okno\/(settings|manual|contact|login)$/.exec(window.location.hash)?.[1] ?? 'manual';
  return {default: () => <Tool kind={kind} />};
});

/** Co pobrać w tle po pokazaniu strony. */
const NEXT: Partial<Record<PageId, (keyof typeof parts)[]>> = {
  home: ['login', 'app'], manual: ['login'], privacy: ['login'], terms: ['login'], login: ['app'], account: ['app'], app: ['account'],
};
function usePrefetch(page: PageId | null) {
  useEffect(() => {
    const next = page ? NEXT[page] : undefined;
    if (!next) return;
    const idle = (window as {requestIdleCallback?: (cb: () => void) => number}).requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 300));
    idle(() => { for (const key of next) void parts[key]().catch(() => {}); });
  }, [page]);
}

/** Desktop: podpowiedzi pisowni z systemu w naszym menu kontekstowym (ADR-009). */
const bridge = desktop();
/** macOS: krótkie pytania jako arkusz systemu (decyzja właściciela 2026-12-21), Windows i Linux: nasze okna. */
const nativeDialog: NativeDialog | undefined = bridge?.platform === 'darwin' ? r => bridge.messageBox(r) : undefined;
const spell: SpellSource | undefined = bridge ? {onMenu: l => bridge.onSpellMenu(l), fix: w => bridge.spellFix(w), learn: w => bridge.spellLearn(w)} : undefined;

/** Desktop: okno (przyciski okna, tło, elementy systemu) w motywie interfejsu (ADR-009). */
function DesktopTheme() {
  const {pref, theme} = useTheme();
  useEffect(() => { desktop()?.setTheme(pref, theme); }, [pref, theme]);
  return null;
}

export function App() {
  return (
    <I18nProvider>
      <ThemeProvider>
        <DialogProvider native={nativeDialog}>
          <ToastProvider>
            <Suspense fallback={null}><Page /></Suspense>
            <TooltipLayer />
            <ContextMenuLayer spell={spell} paste={bridge ? () => bridge.paste() : undefined} />
            <DesktopTheme />
          </ToastProvider>
        </DialogProvider>
      </ThemeProvider>
    </I18nProvider>
  );
}

/** Widok z adresu według mapy stron (@verseon/core): /pl/, /en/login/ itd. Adres spoza mapy to strona 404. */
function Page() {
  useLocationHref();
  useLinkInterception();
  const profile = useDeviceAttributes();
  const phone = !desktop() && profile.formFactor === 'phone';
  const page = currentPage();
  usePrefetch(phone ? null : page);
  useEffect(() => { if (phone) void signOut(true); }, [phone, page]);
  // Nie montuj formularza, obsługi linku z poczty ani mechanizmu zajmowania konta pod blokadą.
  if (phone && (page === 'app' || page === 'account' || page === 'login' || page === 'loginConfirm' || page === 'loginReset')) {
    return <WindowGuard onBack={() => navigate(sitePath('home'), {replace: true})}>{null}</WindowGuard>;
  }
  // Natywne okno desktopu (ustawienia, dokumenty, kontakt): ta sama paczka, widok z #/okno/<rodzaj>.
  if (desktop() && /^#\/okno\/(settings|manual|contact|login)$/.test(window.location.hash)) return <ToolWindowPage />;
  // Aplikacja desktopowa startuje z app://verseon/index.html: korzeń to od razu aplikacja.
  if (desktop() && page === 'home') return <Workspace />;
  switch (page) {
    case 'home': return <HomePage />;
    case 'app': return <AppPage />;
    case 'login': return <LoginPage />;
    case 'loginConfirm': return <ConfirmPage />;
    case 'loginReset': return <ResetPage />;
    case 'account': return <AccountPage />;
    case 'manual': return <ManualPage />;
    case 'privacy': return <PrivacyPage />;
    case 'terms': return <TermsPage />;
    case 'connect': return <ConnectPage />;
    case 'desktopCaptcha': return <DesktopCaptchaPage />;
    default: return <NotFoundPage />;
  }
}
