import {describe, expect, it} from 'vitest';
import {formatShortcut, isContextMenuKey, matchShortcut} from './shortcuts';
import {actionMenuItems, actionState, type Action} from './actions';
import {placeAtPoint} from './position';

const key = (code: string, m: Partial<{ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean}> = {}) =>
  ({code, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...m});

describe('skróty', () => {
  it('zapis na Windows i Linux oraz na Macu', () => {
    expect(formatShortcut({key: 'KeyN', mod: true, shift: true}, false)).toBe('Ctrl+Shift+N');
    expect(formatShortcut({key: 'KeyN', mod: true, shift: true}, true)).toBe('⌘⇧N');
    expect(formatShortcut({key: 'Delete'}, true)).toBe('Fn⌫');
    expect(formatShortcut({key: 'F2'}, false)).toBe('F2');
  });
  it('rozpoznanie po fizycznym klawiszu, Ctrl albo ⌘ zależnie od systemu', () => {
    expect(matchShortcut(key('KeyD', {ctrlKey: true}), {key: 'KeyD', mod: true}, false)).toBe(true);
    expect(matchShortcut(key('KeyD', {metaKey: true}), {key: 'KeyD', mod: true}, false)).toBe(false);
    expect(matchShortcut(key('KeyD', {metaKey: true}), {key: 'KeyD', mod: true}, true)).toBe(true);
    expect(matchShortcut(key('KeyD', {ctrlKey: true, shiftKey: true}), {key: 'KeyD', mod: true}, false)).toBe(false);
  });
  it('klawisz Menu i Shift+F10', () => {
    expect(isContextMenuKey({key: 'ContextMenu', shiftKey: false})).toBe(true);
    expect(isContextMenuKey({key: 'F10', shiftKey: true})).toBe(true);
    expect(isContextMenuKey({key: 'F10', shiftKey: false})).toBe(false);
  });
});

describe('rejestr akcji', () => {
  type C = {sel: boolean};
  const actions: Action<C>[] = [
    {id: 'a', label: 'gallery.edit', shortcut: {key: 'F2'}, menu: ['item'], group: 'edit', enabled: c => (c.sel ? true : 'gallery.selectOne'), run: () => {}},
    {id: 'b', label: 'gallery.delete', menu: ['item'], group: 'danger', visible: c => c.sel, run: () => {}},
    {id: 'c', label: 'gallery.selectAll', menu: ['list'], run: () => {}},
  ];
  const t = (k: string) => k;
  it('stan: niewidoczna, niedostępna z powodem, dostępna', () => {
    expect(actionState(actions[1]!, {sel: false})).toEqual({visible: false, enabled: false});
    expect(actionState(actions[0]!, {sel: false})).toEqual({visible: true, enabled: false, reason: 'gallery.selectOne'});
    expect(actionState(actions[0]!, {sel: true})).toEqual({visible: true, enabled: true});
  });
  it('pozycje menu dla celu: grupy, skrót, powód', () => {
    const items = actionMenuItems(actions, 'item', {sel: false}, t);
    expect(items.map(i => i.id)).toEqual(['a']);
    expect(items[0]).toMatchObject({disabled: true, reason: 'gallery.selectOne', group: 'edit'});
    expect(actionMenuItems(actions, 'item', {sel: true}, t).map(i => i.group)).toEqual(['edit', 'danger']);
  });
});

describe('menu w punkcie', () => {
  const view = {w: 1000, h: 700};
  it('w prawo i w dół od kursora', () => expect(placeAtPoint(100, 100, {width: 200, height: 150}, view)).toMatchObject({left: 100, top: 100}));
  it('przy prawej i dolnej krawędzi w lewo i w górę', () => expect(placeAtPoint(950, 650, {width: 200, height: 150}, view)).toMatchObject({left: 750, top: 500}));
  it('wyższe niż okno: od górnego marginesu', () => expect(placeAtPoint(10, 10, {width: 200, height: 900}, view)).toMatchObject({left: 10, top: 8}));
});
