import {forwardRef, useRef, type CSSProperties, type KeyboardEvent, type ReactNode} from 'react';
import {Icon} from './icon';

/**
 * Pozycja menu. group: pozycje z różnych grup dzieli linia. shortcut: gotowy tekst skrótu (formatShortcut).
 * disabled z reason: pozycja szara, powód w podpowiedzi (jak w BaseExplorerze Familijnej).
 */
export interface MenuItem {id: string; label: string; icon?: string; danger?: boolean; disabled?: boolean; reason?: string; shortcut?: string; group?: string}

interface Props {
  items: MenuItem[]; label: string; onSelect: (item: MenuItem) => void;
  /** Escape (focus: wróć do miejsca, z którego otwarto) i Tab. */ onClose: (focus: boolean) => void;
  className?: string; style?: CSSProperties; testId?: string; before?: ReactNode;
}

const enabledItems = (box: HTMLElement | null) => [...(box?.querySelectorAll<HTMLElement>('.menu-item:not([aria-disabled="true"])') ?? [])];
export const focusFirstItem = (box: HTMLElement | null) => enabledItems(box)[0]?.focus({preventScroll: true});

/**
 * Lista menu (role menu), wspólna dla menu pod przyciskiem i menu kontekstowego: strzałki, Home/End po dostępnych
 * pozycjach, Enter i Spacja wykonują, Escape i Tab zamykają. Pozycja wykonuje się tylko po wciśnięciu, które zaczęło się
 * w menu (albo z klawiatury): palec puszczony po przytrzymaniu nie wybiera pozycji pod sobą.
 */
export const MenuList = forwardRef<HTMLDivElement, Props>(function MenuList({items, label, onSelect, onClose, className = '', style, testId, before}, ref) {
  const box = useRef<HTMLDivElement | null>(null);
  const pressed = useRef(false);
  const onKey = (e: KeyboardEvent) => {
    const list = enabledItems(box.current);
    const i = list.indexOf(document.activeElement as HTMLElement);
    const next = ({ArrowDown: (i + 1) % list.length, ArrowUp: (i - 1 + list.length) % list.length, Home: 0, End: list.length - 1} as Record<string, number>)[e.key];
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(true); }
    else if (e.key === 'Tab') { e.preventDefault(); onClose(false); }
    else if (next !== undefined && list.length) { e.preventDefault(); e.stopPropagation(); list[next]?.focus(); }
  };
  let group: string | undefined;
  return (
    <div ref={el => { box.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el; }}
      className={'context-menu ' + className} role="menu" tabIndex={-1} aria-label={label} style={style} onKeyDown={onKey} data-testid={testId}
      onPointerDown={() => { pressed.current = true; }}
      onContextMenu={e => e.preventDefault()}>
      {before}
      {items.map((it, idx) => {
        const sep = idx > 0 && it.group !== group;
        group = it.group;
        return [
          sep && <div key={it.id + ':sep'} className="cm-sep" role="separator" />,
          <button key={it.id} type="button" role="menuitem" className={'menu-item' + (it.danger ? ' is-danger' : '')} data-action={it.id}
            aria-disabled={it.disabled || undefined} data-tooltip={it.disabled && it.reason ? it.reason : undefined}
            onClick={e => {
              if (!pressed.current && e.detail !== 0) return;
              pressed.current = false;
              if (!it.disabled) onSelect(it);
            }}>
            {it.icon && <Icon name={it.icon} />}<span>{it.label}</span>{it.shortcut && <kbd className="cm-kbd">{it.shortcut}</kbd>}
          </button>,
        ];
      })}
    </div>
  );
});
