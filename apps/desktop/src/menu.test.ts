import {describe, expect, it} from 'vitest';
import {menuTemplate, parseAppMenu} from './menu';

const good = [
  {label: 'VerseOn', app: true, items: [{id: 'app.settings', label: 'Ustawienia…', accelerator: 'CmdOrCtrl+,'}, {separator: true}, {role: 'hide', label: 'Ukryj'}, {role: 'quit', label: 'Zakończ'}]},
  {label: 'Widok', items: [{id: 'mode.bible', label: 'Biblia', accelerator: 'CmdOrCtrl+1', checked: true}]},
];

describe('menu aplikacji', () => {
  it('przyjmuje poprawne menu', () => expect(parseAppMenu(good)).toHaveLength(2));
  it('odrzuca nieznaną rolę, złe id, za długi napis i zły akcelerator', () => {
    expect(parseAppMenu([{label: 'X', items: [{role: 'toggleDevTools', label: 'x'}]}])).toBeNull();
    expect(parseAppMenu([{label: 'X', items: [{id: 'a b', label: 'x'}]}])).toBeNull();
    expect(parseAppMenu([{label: 'X'.repeat(81), items: []}])).toBeNull();
    expect(parseAppMenu([{label: 'X', items: [{id: 'a', label: 'x', accelerator: '<script>'}]}])).toBeNull();
    expect(parseAppMenu('menu')).toBeNull();
  });
  it('sekcja aplikacji i role ukrywania tylko na macOS; pozycja z id wraca przez onAction', () => {
    const menu = parseAppMenu(good)!;
    expect(menuTemplate(menu, false, () => {}).map(s => s.label)).toEqual(['Widok']);
    const seen: string[] = [];
    const mac = menuTemplate(menu, true, id => seen.push(id));
    const app = mac[0]!.submenu as Electron.MenuItemConstructorOptions[];
    expect(app.map(i => i.role ?? i.type ?? i.label)).toEqual(['Ustawienia…', 'separator', 'hide', 'quit']);
    (app[0]!.click as () => void)();
    expect(seen).toEqual(['app.settings']);
    const view = mac[1]!.submenu as Electron.MenuItemConstructorOptions[];
    expect(view[0]).toMatchObject({type: 'checkbox', checked: true, accelerator: 'CmdOrCtrl+1'});
  });
});
