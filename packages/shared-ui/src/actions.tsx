import {useEffect, useRef, type ButtonHTMLAttributes} from 'react';
import type {MessageKey} from '@verseon/i18n';
import {Icon} from './icon';
import {useI18n} from './i18n';
import type {MenuItem} from './menu-list';
import {formatShortcut, isMacPlatform, matchShortcut, shortcutsBlocked, type Shortcut} from './shortcuts';

/**
 * Rejestr akcji (wzorzec BaseExplorera Familijnej, actions/registry.js): każda czynność zapisana raz. Przycisk paska,
 * pozycja menu kontekstowego, skrót klawiszowy i podpowiedź czytają z tego samego wpisu, więc każdy skrót ma swój
 * przycisk i odwrotnie (zasada UI: wszystko z klawiatury, każda czynność klawiaturowa poza pisaniem ma przycisk).
 *
 *   label    klucz tłumaczenia (albo funkcja kontekstu)
 *   hint     opcjonalny opis do podpowiedzi (druga linia)
 *   shortcut skrót pokazywany w menu i podpowiedzi; altShortcut drugi, bez pokazywania
 *   appMenu  sekcja menu aplikacji desktopu (pasek menu macOS); menu rośnie razem z rejestrem
 *   menu     cele menu kontekstowego, w których akcja się pojawia (np. „song”, „list”); group: grupa w menu
 *   visible  „ma tu sens” (nie: przycisk i pozycja znikają)
 *   enabled  true albo klucz powodu (pozycja szara, powód w podpowiedzi; ze skrótu nic się nie dzieje)
 */
export interface Action<C> {
  id: string;
  label: MessageKey | ((ctx: C) => MessageKey);
  hint?: MessageKey;
  icon?: string; danger?: boolean;
  shortcut?: Shortcut; altShortcut?: Shortcut;
  menu?: string[]; group?: string;
  /** Sekcja menu aplikacji w desktopie (np. „view”, „help”); kolejność jak w rejestrze. */
  appMenu?: string;
  visible?: (ctx: C) => boolean;
  enabled?: (ctx: C) => true | MessageKey;
  run: (ctx: C) => unknown;
}

export interface ActionState {visible: boolean; enabled: boolean; reason?: MessageKey}
export function actionState<C>(a: Action<C>, ctx: C): ActionState {
  const visible = a.visible ? a.visible(ctx) : true;
  if (!visible) return {visible, enabled: false};
  const ok = a.enabled ? a.enabled(ctx) : true;
  return ok === true ? {visible, enabled: true} : {visible, enabled: false, reason: ok};
}

type T = (key: MessageKey) => string;
const labelOf = <C,>(a: Action<C>, ctx: C, t: T) => t(typeof a.label === 'function' ? a.label(ctx) : a.label);

/** Pozycje menu kontekstowego dla celu (np. „song”): kolejność grup jak w rejestrze, linia między grupami. */
export function actionMenuItems<C>(actions: Action<C>[], target: string, ctx: C, t: T): (MenuItem & {run: () => void})[] {
  return actions.filter(a => a.menu?.includes(target)).flatMap(a => {
    const st = actionState(a, ctx);
    if (!st.visible) return [];
    return [{id: a.id, label: labelOf(a, ctx, t), icon: a.icon, danger: a.danger, group: a.group, shortcut: formatShortcut(a.shortcut),
      disabled: !st.enabled, reason: st.reason && t(st.reason), run: () => void runAction(a, ctx)}];
  });
}

/** Jedna ścieżka wykonania dla paska, menu i skrótów: widoczność, dostępność, wykonanie. */
export async function runAction<C>(a: Action<C>, ctx: C): Promise<boolean> {
  if (!actionState(a, ctx).enabled) return false;
  await a.run(ctx);
  return true;
}

/**
 * Skróty z rejestru na całym dokumencie. Milkną przy pisaniu, w menu i przy otwartym oknie; przytrzymany klawisz
 * nie powtarza akcji. getCtx czyta bieżący stan w chwili naciśnięcia.
 */
export function useActionShortcuts<C>(actions: Action<C>[], getCtx: () => C, enabled = true) {
  const latest = useRef({actions, getCtx});
  latest.current = {actions, getCtx};
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || shortcutsBlocked()) return;
      const a = latest.current.actions.find(x => matchShortcut(e, x.shortcut) || matchShortcut(e, x.altShortcut));
      if (!a) return;
      e.preventDefault();
      if (!e.repeat) void runAction(a, latest.current.getCtx());
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [enabled]);
}

/**
 * Przycisk akcji z rejestru: ikona, podpowiedź z nazwą, skrótem i opisem (albo powodem niedostępności).
 * Niedostępny przycisk ma aria-disabled zamiast disabled, żeby podpowiedź z powodem dała się pokazać.
 */
export function ActionButton<C>({action, ctx, text = false, size = 'sm', className = '', ...rest}: {action: Action<C>; ctx: C; text?: boolean; size?: 'sm' | 'xs'} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>) {
  const {t} = useI18n();
  const st = actionState(action, ctx);
  if (!st.visible) return null;
  const label = labelOf(action, ctx, t);
  return (
    <button type="button" className={['btn', size, action.danger ? 'danger' : '', className].filter(Boolean).join(' ')} data-action={action.id}
      aria-label={text ? undefined : label} aria-disabled={!st.enabled || undefined} aria-keyshortcuts={ariaShortcut(action.shortcut)}
      data-tooltip={label} data-tooltip-kbd={formatShortcut(action.shortcut) || undefined}
      data-tooltip-desc={st.reason ? t(st.reason) : action.hint ? t(action.hint) : undefined}
      onClick={() => void runAction(action, ctx)} {...rest}>
      {action.icon && <Icon name={action.icon} animated />}{text && <span>{label}</span>}
    </button>
  );
}

/** aria-keyshortcuts: zapis WAI-ARIA („Control+Shift+N”, na Macu „Meta+…”). */
function ariaShortcut(sc: Shortcut | undefined): string | undefined {
  if (!sc) return undefined;
  const mac = isMacPlatform();
  const key = sc.key.replace(/^Key/, '').replace(/^Digit/, '');
  return [sc.mod && (mac ? 'Meta' : 'Control'), sc.alt && 'Alt', sc.shift && 'Shift', key].filter(Boolean).join('+');
}
