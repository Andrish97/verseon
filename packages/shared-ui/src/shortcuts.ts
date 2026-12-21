import {editable} from './keyboard';

// Skróty klawiszowe jak w BaseExplorerze Familijnej (platform.js): rozpoznanie po e.code (fizyczny klawisz),
// więc działają przy każdym układzie klawiatury (także ukraińskim) i z Option na Macu.
// Mac: ⌘ zamiast Ctrl, zapis „⌘⇧N”; Windows i Linux: „Ctrl+Shift+N”.

/** Skrót: key to KeyboardEvent.code („KeyN”, „Delete”, „F2”, „Enter”…), mod to Ctrl albo ⌘. */
export interface Shortcut {key: string; mod?: boolean; shift?: boolean; alt?: boolean}

export const isMacPlatform = (nav: {platform?: string; userAgent?: string} | undefined = typeof navigator === 'undefined' ? undefined : navigator) =>
  !!nav && /mac|iphone|ipad/i.test(nav.platform || nav.userAgent || '');

interface KeyLike {code: string; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean; altKey: boolean}

export function matchShortcut(e: KeyLike, sc: Shortcut | undefined, mac = isMacPlatform()): boolean {
  if (!sc || e.code !== sc.key) return false;
  const mod = mac ? e.metaKey : e.ctrlKey;
  return mod === !!sc.mod && e.shiftKey === !!sc.shift && e.altKey === !!sc.alt;
}

const KEY_LABEL: Record<string, {win: string; mac: string}> = {
  Delete: {win: 'Delete', mac: 'Fn⌫'},
  Enter: {win: 'Enter', mac: '⏎'},
  Backspace: {win: 'Backspace', mac: '⌫'},
  Escape: {win: 'Esc', mac: 'Esc'},
  Space: {win: 'Spacja', mac: 'Spacja'},
  ArrowUp: {win: '↑', mac: '↑'}, ArrowDown: {win: '↓', mac: '↓'}, ArrowLeft: {win: '←', mac: '←'}, ArrowRight: {win: '→', mac: '→'},
  Comma: {win: ',', mac: ','}, Period: {win: '.', mac: '.'}, Slash: {win: '/', mac: '/'},
};

/** Tekst skrótu do menu i podpowiedzi: „Ctrl+Shift+N” albo „⌘⇧N”. */
export function formatShortcut(sc: Shortcut | undefined, mac = isMacPlatform()): string {
  if (!sc) return '';
  const name = KEY_LABEL[sc.key]?.[mac ? 'mac' : 'win'] ?? sc.key.replace(/^Key/, '').replace(/^Digit/, '');
  if (mac) return `${sc.mod ? '⌘' : ''}${sc.alt ? '⌥' : ''}${sc.shift ? '⇧' : ''}${name}`;
  return [sc.mod && 'Ctrl', sc.alt && 'Alt', sc.shift && 'Shift', name].filter(Boolean).join('+');
}

/** Klawisz otwierający menu kontekstowe z klawiatury: Menu albo Shift+F10. */
export const isContextMenuKey = (e: {key: string; shiftKey: boolean}) => e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey);

/** Skróty aplikacji milkną przy pisaniu w polu, w otwartym menu i przy otwartym oknie (jedna bramka jak w Familijnej). */
export function shortcutsBlocked(doc: Document = document): boolean {
  const el = doc.activeElement;
  if (editable(el)) return true;
  if (el?.closest('[role="menu"], [role="listbox"]')) return true;
  return !!doc.querySelector('.uni-modal, .blocking-overlay, .context-menu');
}

/** Skrót w zapisie akceleratora Electrona (menu aplikacji): „CmdOrCtrl+Shift+N”, „F2”, „Delete”. */
export function formatAccelerator(sc: Shortcut | undefined): string | undefined {
  if (!sc) return undefined;
  const key = sc.key.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Arrow/, '');
  const named: Record<string, string> = {Comma: ',', Period: '.', Slash: '/', Minus: '-', Equal: '=', Space: 'Space', Escape: 'Esc'};
  return [sc.mod && 'CmdOrCtrl', sc.alt && 'Alt', sc.shift && 'Shift', named[key] ?? key].filter(Boolean).join('+');
}
