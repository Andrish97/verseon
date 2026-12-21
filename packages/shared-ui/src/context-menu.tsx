import {useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {useNoNativeDrag} from './drag';
import {createPortal} from 'react-dom';
import {useI18n} from './i18n';
import {editable} from './keyboard';
import {MenuList, focusFirstItem, type MenuItem} from './menu-list';
import {placeAtPoint, placementStyle, type Placement} from './position';
import {isContextMenuKey, isMacPlatform, formatShortcut} from './shortcuts';
import {useToast} from './overlays';

/**
 * Menu kontekstowe w całym systemie (strony, aplikacja web, panel admina, desktop), wzorzec BaseExplorera Familijnej
 * (context-menu.js, mobile.js). Otwiera je prawy przycisk (na macOS też Ctrl+klik), klawisz Menu i Shift+F10
 * (przy elemencie z fokusem) oraz przytrzymanie palcem przez 0,5 s (ruch ponad 10 px anuluje). Na komputerze menu
 * stoi przy kursorze, w układzie arkuszy (telefon, wąskie okno: :root[data-sheet]) wysuwa się od dołu jak okna.
 * Shift + prawy przycisk zostawia menu przeglądarki (tłumacz, narzędzia dewelopera). W miejscu bez pozycji nie ma menu.
 */
export interface ContextItem extends MenuItem {run: () => void}
type Provider = (ev: {target: Element}) => ContextItem[];

const providers = new WeakMap<Element, Provider>();

/** Pozycje menu kontekstowego elementu. items wywołuje się przy otwarciu (np. najpierw zaznacza kliknięty wiersz). */
export function useContextMenu<E extends HTMLElement>(items: Provider) {
  const latest = useRef(items);
  latest.current = items;
  return useCallback((el: E | null) => {
    if (!el) return;
    providers.set(el, ev => latest.current(ev));
    el.setAttribute('data-context-menu', '');
  }, []);
}

/**
 * Podpowiedzi pisowni z systemu (desktop): przeglądarka nie daje ich stronie, Electron tak. W polu z pisownią
 * warstwa nie blokuje zdarzenia contextmenu, a proces główny odsyła słowo i podpowiedzi; menu pokazuje je na górze.
 */
export interface SpellSource {
  onMenu(listener: (m: {x: number; y: number; word: string; suggestions: string[]}) => void): () => void;
  fix(word: string): void;
  learn(word: string): void;
}

export const LONG_PRESS_MS = 500;
export const LONG_PRESS_MOVE = 10;
const SCROLL_GRACE_MS = 250;
const CLOSE_MS = 230;

interface Open {items: ContextItem[]; x: number; y: number; sheet: boolean; keyboard: boolean; back: HTMLElement | null}

function findProvider(target: Element | null): {el: Element; provider: Provider} | null {
  for (let el = target; el; el = el.parentElement) {
    const provider = providers.get(el);
    if (provider) return {el, provider};
  }
  return null;
}

/** Warstwa menu kontekstowego: jedna na aplikację, obok podpowiedzi i dymków (w ToastProvider). */
/**
 * spell: podpowiedzi pisowni z systemu (desktop). paste: wklejanie przez system (desktop), bo strona nie dostaje
 * schowka bez zgody, a Electron nie wkleja przez execCommand.
 */
export function ContextMenuLayer({spell, paste}: {spell?: SpellSource; paste?: () => void} = {}) {
  useNoNativeDrag();
  const {t} = useI18n();
  const toast = useToast();
  const [open, setOpen] = useState<Open | null>(null);
  const [place, setPlace] = useState<Placement | null>(null);
  const [closing, setClosing] = useState(false);
  const menu = useRef<HTMLDivElement>(null);
  const openedAt = useRef(0);
  const swallowUntil = useRef(0);
  const swallowClick = useRef(false);
  const state = useRef<Open | null>(null);
  state.current = open;

  const hide = useCallback((focus = false, animate = false) => {
    const cur = state.current;
    if (!cur) return;
    const done = () => { setOpen(null); setPlace(null); setClosing(false); if (focus) cur.back?.focus({preventScroll: true}); };
    if (animate && cur.sheet && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setClosing(true); setTimeout(done, CLOSE_MS); }
    else done();
  }, []);

  // Pozycje domyślne: pole tekstowe, zaznaczony tekst, link.
  const defaults = useCallback((target: Element, touch: boolean): ContextItem[] => {
    const mac = isMacPlatform();
    const sc = (key: string) => formatShortcut({key, mod: true}, mac);
    const field = target.closest('input, textarea, [contenteditable=""], [contenteditable="true"]');
    if (field && editable(field) && !touch) return fieldItems(field as HTMLElement, t, sc, toast, paste);
    const items: ContextItem[] = [];
    // Zaznaczony tekst, w który kliknięto (nie zaznaczenie w polu ani gdzie indziej na stronie).
    const sel = window.getSelection();
    const text = sel && !sel.isCollapsed && sel.rangeCount && sel.getRangeAt(0).intersectsNode(target) ? sel.toString() : '';
    if (text.trim()) items.push({id: 'text.copy', label: t('ctx.copy'), icon: 'copy', shortcut: sc('KeyC'), group: 'text', run: () => void copyText(text)});
    const link = target.closest<HTMLAnchorElement>('a[href]');
    if (link) {
      items.push({id: 'link.open', label: t('ctx.openLink'), icon: 'arrow-right', group: 'link', run: () => link.click()});
      items.push({id: 'link.copy', label: t('ctx.copyLink'), icon: 'copy', group: 'link', run: () => void copyText(link.href).then(ok => toast(t(ok ? 'ctx.copied' : 'ctx.copyFailed'), ok ? 'info' : 'error'))});
    }
    return items;
  }, [t, toast, paste]);

  const show = useCallback((target: Element, x: number, y: number, how: 'mouse' | 'touch' | 'keyboard') => {
    const found = findProvider(target);
    const own = found ? found.provider({target}) : [];
    const items = own.length ? own : defaults(target, how === 'touch');
    if (!items.length) { hide(); return false; }
    const back = document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : (found?.el as HTMLElement | undefined) ?? null;
    openedAt.current = performance.now();
    setClosing(false);
    setPlace(null);
    setOpen({items, x, y, sheet: document.documentElement.hasAttribute('data-sheet'), keyboard: how === 'keyboard', back});
    return true;
  }, [defaults, hide]);

  useEffect(() => {
    let press: {id: number; x: number; y: number; target: Element; timer: number} | null = null;
    const cancelPress = () => { if (press) clearTimeout(press.timer); press = null; };
    const onContext = (e: MouseEvent) => {
      if (performance.now() < swallowUntil.current) { e.preventDefault(); return; }
      if (menu.current?.contains(e.target as Node)) { e.preventDefault(); return; }
      if (e.shiftKey && e.button === 2) return; // furtka: menu przeglądarki
      const target = e.target as Element;
      const touch = !!press || (e as PointerEvent).pointerType === 'touch';
      // Systemowe menu edycji zostaje: na dotyku w każdym polu (uchwyty zaznaczenia), wszędzie w polach bez API
      // zaznaczenia (email, number), w których nie da się odtworzyć zaznaczenia dla Wytnij, Kopiuj i Wklej.
      if (editable(target) && (touch || !hasSelectionApi(target))) return;
      // Desktop, pole z pisownią: menu otworzy odpowiedź procesu głównego ze słowem i podpowiedziami.
      if (spell && editable(target) && target.spellcheck && e.button === 2) return;
      // Dotyk: menu otwiera nasze przytrzymanie; systemowe (Android) tylko połykamy.
      if (touch) { e.preventDefault(); return; }
      e.preventDefault();
      // Klawisz Menu bez naszego keydown (np. system przekazał tylko contextmenu): punkt przy elemencie.
      if (e.button !== 2 && e.clientX === 0 && e.clientY === 0) { openAtElement(target); return; }
      show(target, e.clientX, e.clientY, 'mouse');
    };
    const openAtElement = (target: Element) => {
      const el = (target === document.body ? document.activeElement : target) ?? document.body;
      const r = el.getBoundingClientRect();
      show(el, r.left + Math.min(24, r.width / 2), r.bottom, 'keyboard');
    };
    const onKey = (e: KeyboardEvent) => {
      if (!isContextMenuKey(e) || e.defaultPrevented) return;
      if (menu.current?.contains(document.activeElement)) { e.preventDefault(); return; }
      e.preventDefault();
      swallowUntil.current = performance.now() + 800; // contextmenu, które przeglądarka wyśle po klawiszu
      openAtElement(document.activeElement ?? document.body);
    };
    const onDown = (e: PointerEvent) => {
      swallowClick.current = false;
      if (state.current && !menu.current?.contains(e.target as Node)) hide(false, true);
      if (e.pointerType === 'mouse' || !e.isPrimary) return;
      const target = e.target as Element;
      if (editable(target) || menu.current?.contains(target)) return;
      if (!findProvider(target) && !target.closest('a[href]')) return;
      cancelPress();
      press = {id: e.pointerId, x: e.clientX, y: e.clientY, target, timer: window.setTimeout(() => {
        const p = press;
        press = null;
        if (!p || !show(p.target, p.x, p.y, 'touch')) return;
        swallowUntil.current = performance.now() + 800;
        swallowClick.current = true;
        navigator.vibrate?.(8);
      }, LONG_PRESS_MS)};
    };
    const onMove = (e: PointerEvent) => { if (press && e.pointerId === press.id && Math.hypot(e.clientX - press.x, e.clientY - press.y) > LONG_PRESS_MOVE) cancelPress(); };
    // Klik po puszczeniu palca, który otworzył menu, nie trafia w element pod spodem.
    const onClick = (e: MouseEvent) => {
      if (!swallowClick.current || menu.current?.contains(e.target as Node)) return;
      swallowClick.current = false;
      e.preventDefault(); e.stopPropagation();
    };
    const onScroll = (e: Event) => {
      cancelPress();
      if (!state.current || menu.current?.contains(e.target as Node) || performance.now() - openedAt.current < SCROLL_GRACE_MS) return;
      hide(false, true);
    };
    const onResize = () => { if (state.current && !state.current.sheet) hide(); };
    const onBlur = () => { cancelPress(); hide(); };
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape' && state.current) { e.preventDefault(); e.stopPropagation(); hide(true, true); } };
    document.addEventListener('contextmenu', onContext);
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('keydown', onEsc, true);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('pointermove', onMove, true);
    document.addEventListener('pointerup', cancelPress, true);
    document.addEventListener('pointercancel', cancelPress, true);
    document.addEventListener('click', onClick, true);
    document.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('blur', onBlur);
    return () => {
      cancelPress();
      document.removeEventListener('contextmenu', onContext);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('keydown', onEsc, true);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('pointermove', onMove, true);
      document.removeEventListener('pointerup', cancelPress, true);
      document.removeEventListener('pointercancel', cancelPress, true);
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('blur', onBlur);
    };
  }, [show, hide]);

  useEffect(() => spell?.onMenu(m => {
    const field = document.activeElement;
    if (!field || !editable(field)) return;
    const own: ContextItem[] = m.word ? [
      ...(m.suggestions.length
        ? m.suggestions.map((w, i) => ({id: `spell.${i}`, label: w, group: 'spell', run: () => spell.fix(w)}))
        : [{id: 'spell.none', label: t('ctx.noSuggestions'), group: 'spell', disabled: true, run: () => undefined}]),
      {id: 'spell.learn', label: t('ctx.learn'), icon: 'plus', group: 'spell-learn', run: () => spell.learn(m.word)},
    ] : [];
    const items = [...own, ...defaults(field, false)];
    openedAt.current = performance.now();
    setClosing(false);
    setPlace(null);
    setOpen({items, x: m.x, y: m.y, sheet: document.documentElement.hasAttribute('data-sheet'), keyboard: false, back: field});
  }), [spell, defaults, t]);

  useLayoutEffect(() => {
    if (!open || open.sheet || !menu.current) return;
    const m = menu.current.getBoundingClientRect();
    setPlace(placeAtPoint(open.x, open.y, {width: m.width, height: m.height}, {w: innerWidth, h: innerHeight}));
  }, [open]);
  // Z klawiatury fokus od razu na pierwszej pozycji; z myszy na menu (strzałki działają od razu).
  useEffect(() => {
    if (!open || (!open.sheet && !place)) return;
    if (open.keyboard) focusFirstItem(menu.current);
    else menu.current?.focus({preventScroll: true});
  }, [open, place]);

  if (!open) return null;
  const style = open.sheet ? undefined : {...placementStyle(place), visibility: place ? 'visible' as const : 'hidden' as const};
  const cls = (open.sheet ? 'is-sheet' : '') + (closing ? ' is-closing' : '');
  return createPortal(
    <>
      {open.sheet && <div className={'context-menu-backdrop' + (closing ? ' is-closing' : '')} aria-hidden="true" />}
      <MenuList ref={menu} label={t('ctx.label')} items={open.items} className={cls} style={style} testId="context-menu"
        onClose={focus => hide(focus, true)} onSelect={it => { hide(); (it as ContextItem).run(); }}
        before={open.sheet ? <SheetHandle menu={menu} onClose={() => hide(false, true)} label={t('ui.close')} /> : undefined} />
    </>, document.body);
}

/** Uchwyt arkusza: stuknięcie albo przeciągnięcie w dół zamyka (jak uchwyt okien od dołu). */
function SheetHandle({menu, onClose, label}: {menu: React.RefObject<HTMLDivElement | null>; onClose: () => void; label: string}) {
  const drag = useRef<{y: number; last: number; t: number; v: number; moved: boolean} | null>(null);
  const set = (px: number) => menu.current?.style.setProperty('--cm-drag', `${Math.max(0, px)}px`);
  return (
    <button type="button" className="cm-handle" aria-label={label} tabIndex={-1}
      onPointerDown={e => { drag.current = {y: e.clientY, last: e.clientY, t: e.timeStamp, v: 0, moved: false}; e.currentTarget.setPointerCapture(e.pointerId); menu.current?.classList.add('is-dragging'); }}
      onPointerMove={e => {
        const d = drag.current;
        if (!d) return;
        if (Math.abs(e.clientY - d.y) > 4) d.moved = true;
        d.v = (e.clientY - d.last) / Math.max(1, e.timeStamp - d.t);
        d.last = e.clientY; d.t = e.timeStamp;
        set(e.clientY - d.y);
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        menu.current?.classList.remove('is-dragging');
        if (!d) return;
        const dy = d.last - d.y;
        if (!d.moved || dy > Math.min(160, (menu.current?.offsetHeight ?? 0) * 0.25) || d.v > 0.6) { onClose(); return; }
        menu.current?.classList.add('is-settling');
        set(0);
        setTimeout(() => menu.current?.classList.remove('is-settling'), 240);
      }} />
  );
}

/** Wytnij, kopiuj, wklej, zaznacz wszystko w polu tekstowym; zaznaczenie zapamiętane przy otwarciu menu. */
function fieldItems(field: HTMLElement, t: (k: 'ctx.cut' | 'ctx.copy' | 'ctx.paste' | 'ctx.selectAll' | 'ctx.pasteBlocked') => string, sc: (k: string) => string, toast: (m: string, k?: 'info' | 'error') => void, systemPaste?: () => void): ContextItem[] {
  const input = field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement ? field : null;
  // Pola bez API zaznaczenia (email, number) czytają i ustawiają zaznaczenie z wyjątkiem: tam tylko fokus.
  const api = hasSelectionApi(field);
  const start = api ? input?.selectionStart ?? 0 : 0;
  const end = api ? input?.selectionEnd ?? 0 : 0;
  const range = !input ? window.getSelection()?.rangeCount ? window.getSelection()!.getRangeAt(0).cloneRange() : null : null;
  const selected = input ? end > start : !!range && !range.collapsed;
  const readOnly = input ? input.readOnly || input.disabled : false;
  const secret = input instanceof HTMLInputElement && input.type === 'password';
  const restore = () => {
    field.focus({preventScroll: true});
    if (input) { if (api) input.setSelectionRange(start, end); }
    else if (range) { const s = window.getSelection(); s?.removeAllRanges(); s?.addRange(range); }
  };
  const exec = (cmd: string, arg?: string) => { restore(); return document.execCommand(cmd, false, arg); };
  return [
    {id: 'field.cut', label: t('ctx.cut'), icon: 'cut', shortcut: sc('KeyX'), group: 'clip', disabled: !selected || readOnly || secret, run: () => void exec('cut')},
    {id: 'field.copy', label: t('ctx.copy'), icon: 'copy', shortcut: sc('KeyC'), group: 'clip', disabled: !selected || secret, run: () => void exec('copy')},
    {id: 'field.paste', label: t('ctx.paste'), icon: 'paste', shortcut: sc('KeyV'), group: 'clip', disabled: readOnly, run: () => void (async () => {
      if (systemPaste) { restore(); systemPaste(); return; } // desktop: wkleja system do pola z fokusem
      if (exec('paste')) return;
      try {
        const text = await navigator.clipboard.readText();
        exec('insertText', text); // z historią cofania pola
      } catch { toast(t('ctx.pasteBlocked'), 'error'); }
    })()},
    {id: 'field.selectAll', label: t('ctx.selectAll'), icon: 'select-all', shortcut: sc('KeyA'), group: 'select', run: () => {
      field.focus({preventScroll: true});
      if (input) input.select(); else document.execCommand('selectAll');
    }},
  ];
}

/** Pole z selectionStart (text, search, url, tel, password, textarea) albo contenteditable. */
function hasSelectionApi(el: HTMLElement): boolean {
  if (el instanceof HTMLTextAreaElement) return true;
  if (!(el instanceof HTMLInputElement)) return el.isContentEditable;
  try { return el.selectionStart !== null; } catch { return false; }
}

/** Kopiowanie do schowka: Clipboard API, a gdy go brak, ukryte pole i execCommand. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* dalej */ }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
  document.body.append(area);
  area.select();
  const ok = document.execCommand('copy');
  area.remove();
  return ok;
}
