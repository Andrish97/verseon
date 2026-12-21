import {describe, expect, it} from 'vitest';
import {buildAppMenu, WS_ACTIONS, type WsCtx} from './appMenu';

const ctx = (mode: WsCtx['mode']): WsCtx => ({mode, screen: 'work', setMode: () => {}, toggleScreen: () => {}, open: () => {}});
const t = (k: string) => k;

describe('menu aplikacji z rejestru', () => {
  it('Widok: tryby ze skrótami ⌘1–⌘4, zaznaczony bieżący, Biblioteka tylko w Biblii i Pieśniach', () => {
    const view = buildAppMenu(WS_ACTIONS, ctx('songs'), t).find(s => s.label === 'menu.view')!;
    const ids = view.items.flatMap(i => ('id' in i ? [i.id] : []));
    expect(ids).toEqual(['mode.bible', 'mode.songs', 'mode.announcements', 'mode.media', 'screen.library', 'screen.views']);
    expect(view.items.find(i => 'id' in i && i.id === 'mode.songs')).toMatchObject({checked: true, accelerator: 'CmdOrCtrl+2'});
    const media = buildAppMenu(WS_ACTIONS, ctx('media'), t).find(s => s.label === 'menu.view')!;
    expect(media.items.some(i => 'id' in i && i.id === 'screen.library')).toBe(false);
  });
  it('każda pozycja menu z id ma akcję w rejestrze (przycisk w pasku)', () => {
    const ids = buildAppMenu(WS_ACTIONS, ctx('bible'), t).flatMap(s => s.items.flatMap(i => ('id' in i ? [i.id] : [])));
    for (const id of ids) expect(WS_ACTIONS.some(a => a.id === id)).toBe(true);
  });
});
