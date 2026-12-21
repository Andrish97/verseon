// Rejestr akcji przestrzeni roboczej i menu aplikacji desktopu (ADR-009, zasada właściciela 2026-12-21): menu ma pozycje
// tylko dla czynności, które już działają, i rośnie razem z modułami. Każda pozycja ma przycisk w pasku i ten sam skrót.
import {useEffect, useRef} from 'react';
import type {AppMenuItem, AppMenuSection, DesktopBridge} from '@verseon/core';
import type {MessageKey} from '@verseon/i18n';
import {actionState, formatAccelerator, runAction, type Action} from '@verseon/shared-ui';

export const MODES = ['bible', 'songs', 'announcements', 'media'] as const;
export type Mode = (typeof MODES)[number];
export type Screen = 'work' | 'library' | 'views';
export interface WsCtx {
  mode: Mode; screen: Screen;
  setMode: (m: Mode) => void; toggleScreen: (s: Exclude<Screen, 'work'>) => void;
  open: (kind: 'settings' | 'manual' | 'contact') => void;
}

const MODE_LABEL: Record<Mode, MessageKey> = {bible: 'ws.mode.bible', songs: 'ws.mode.songs', announcements: 'ws.mode.announcements', media: 'ws.mode.media'};
const hasLibrary = (c: WsCtx) => c.mode === 'bible' || c.mode === 'songs';

/** Czynności paska aplikacji. Tryby ⌘1–⌘4 (w web bez skrótu: przeglądarka zajmuje Ctrl+cyfra do kart). */
export const WS_ACTIONS: Action<WsCtx>[] = [
  ...MODES.map((m, i): Action<WsCtx> => ({id: 'mode.' + m, label: MODE_LABEL[m], shortcut: {key: 'Digit' + (i + 1), mod: true}, appMenu: 'view', group: 'modes', run: c => c.setMode(m)})),
  {id: 'screen.library', label: 'ws.library', icon: 'folder-open', shortcut: {key: 'Digit5', mod: true}, appMenu: 'view', group: 'screens', visible: hasLibrary, run: c => c.toggleScreen('library')},
  {id: 'screen.views', label: 'ws.views', icon: 'display', shortcut: {key: 'Digit6', mod: true}, appMenu: 'view', group: 'screens', run: c => c.toggleScreen('views')},
  {id: 'app.settings', label: 'menu.settings', icon: 'settings', shortcut: {key: 'Comma', mod: true}, appMenu: 'app', run: c => c.open('settings')},
  {id: 'help.manual', label: 'nav.page.manual', icon: 'help', appMenu: 'help', run: c => c.open('manual')},
  {id: 'help.contact', label: 'contact.open', icon: 'envelope', appMenu: 'help', run: c => c.open('contact')},
];

const role = (r: Extract<AppMenuItem, {role: string}>['role'], label: string, accelerator?: string): AppMenuItem => ({role: r, label, ...(accelerator ? {accelerator} : {})});
const SEP: AppMenuItem = {separator: true};

/** Sekcje paska menu z rejestru i ról systemowych. checked: bieżący tryb. */
export function buildAppMenu(actions: Action<WsCtx>[], ctx: WsCtx, t: (k: MessageKey) => string): AppMenuSection[] {
  const from = (section: string): AppMenuItem[] => {
    const out: AppMenuItem[] = [];
    let group: string | undefined;
    for (const a of actions) {
      if (a.appMenu !== section) continue;
      const st = actionState(a, ctx);
      if (!st.visible) continue;
      if (out.length && a.group !== group) out.push(SEP);
      group = a.group;
      const label = t(typeof a.label === 'function' ? a.label(ctx) : a.label);
      out.push({id: a.id, label, accelerator: formatAccelerator(a.shortcut), enabled: st.enabled,
        ...(a.id.startsWith('mode.') ? {checked: a.id === 'mode.' + ctx.mode && ctx.screen === 'work'} : {})});
    }
    return out;
  };
  return [
    {label: 'VerseOn', app: true, items: [...from('app'), SEP, role('hide', t('menu.hide')), role('hideOthers', t('menu.hideOthers')), role('unhide', t('menu.showAll')), SEP, role('quit', t('menu.quit'))]},
    {label: t('menu.edit'), items: [role('undo', t('menu.undo')), role('redo', t('menu.redo')), SEP, role('cut', t('ctx.cut')), role('copy', t('ctx.copy')), role('paste', t('ctx.paste')), role('delete', t('menu.delete')), role('selectAll', t('ctx.selectAll'))]},
    {label: t('menu.view'), items: [...from('view'), SEP, role('togglefullscreen', t('menu.fullscreen'))]},
    {label: t('menu.window'), window: true, items: [role('minimize', t('menu.minimize')), role('zoom', t('menu.zoom')), SEP, role('close', t('menu.close')), role('front', t('menu.front'))]},
    {label: t('menu.help'), help: true, items: from('help')},
  ];
}

/** Menu aplikacji w desktopie: wysyła je po każdej zmianie stanu i wykonuje wybrane pozycje przez rejestr. */
export function useAppMenu(bridge: DesktopBridge | null | undefined, ctx: WsCtx, t: (k: MessageKey) => string) {
  const latest = useRef(ctx);
  latest.current = ctx;
  const menu = bridge ? JSON.stringify(buildAppMenu(WS_ACTIONS, ctx, t)) : '';
  useEffect(() => { if (bridge && menu) void bridge.setMenu(JSON.parse(menu) as AppMenuSection[]); }, [bridge, menu]);
  useEffect(() => bridge?.onMenu(id => {
    const a = WS_ACTIONS.find(x => x.id === id);
    if (a) void runAction(a, latest.current);
  }), [bridge]);
}
