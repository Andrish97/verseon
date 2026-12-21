// Menu aplikacji (ADR-009): pasek menu macOS, a w Windows i Linux niewidoczne menu ze skrótami. Interfejs podaje sekcje
// z rejestru akcji (napisy w swoim języku), proces główny sprawdza kształt i buduje menu. Pozycje z id wracają do
// interfejsu kanałem menu:action; role to czynności systemowe (edycja, okno, ukrywanie, zakończenie).
import {APP_MENU_ROLES, type AppMenuItem, type AppMenuRole, type AppMenuSection} from '@verseon/core';

const MAX_SECTIONS = 12;
const MAX_ITEMS = 40;
const text = (v: unknown, max = 80) => (typeof v === 'string' && v.length > 0 && v.length <= max ? v : null);
const ACCEL = /^[A-Za-z0-9+,./?=\-\][;'`\\ ]{1,40}$/;

/** Kształt menu od interfejsu (niezaufany): tylko znane pola, role z listy, rozsądne długości. Błąd: null. */
export function parseAppMenu(input: unknown): AppMenuSection[] | null {
  if (!Array.isArray(input) || input.length > MAX_SECTIONS) return null;
  const out: AppMenuSection[] = [];
  for (const raw of input as Record<string, unknown>[]) {
    const label = text(raw?.label);
    if (!label || !Array.isArray(raw.items) || raw.items.length > MAX_ITEMS) return null;
    const items: AppMenuItem[] = [];
    for (const it of raw.items as Record<string, unknown>[]) {
      if (it?.separator === true) { items.push({separator: true}); continue; }
      const itemLabel = text(it?.label);
      const accelerator = it.accelerator === undefined ? undefined : typeof it.accelerator === 'string' && ACCEL.test(it.accelerator) ? it.accelerator : null;
      if (!itemLabel || accelerator === null) return null;
      if (typeof it.role === 'string') {
        if (!(APP_MENU_ROLES as readonly string[]).includes(it.role)) return null;
        items.push({role: it.role as AppMenuRole, label: itemLabel, ...(accelerator ? {accelerator} : {})});
        continue;
      }
      const id = text(it.id, 60);
      if (!id || !/^[\w.-]+$/.test(id)) return null;
      items.push({id, label: itemLabel, ...(accelerator ? {accelerator} : {}), enabled: it.enabled !== false, ...(typeof it.checked === 'boolean' ? {checked: it.checked} : {})});
    }
    out.push({label, items, ...(raw.app === true ? {app: true} : {}), ...(raw.window === true ? {window: true} : {}), ...(raw.help === true ? {help: true} : {})});
  }
  return out;
}

type Template = Electron.MenuItemConstructorOptions;
/** Szablon Electrona. Sekcja aplikacji tylko na macOS; poza macOS bez ról, których tam nie ma (ukrywanie, na wierzch). */
export function menuTemplate(menu: AppMenuSection[], mac: boolean, onAction: (id: string) => void): Template[] {
  const macOnly: AppMenuRole[] = ['hide', 'hideOthers', 'unhide', 'front'];
  return menu.filter(s => mac || !s.app).map(s => ({
    label: s.label,
    ...(s.window ? {role: 'windowMenu' as const} : s.help ? {role: 'help' as const} : {}),
    submenu: s.items
      .filter(it => mac || !('role' in it) || !macOnly.includes(it.role))
      .map((it): Template => ('separator' in it ? {type: 'separator'}
        : 'role' in it ? {role: it.role, label: it.label, ...(it.accelerator ? {accelerator: it.accelerator} : {})}
          : {label: it.label, accelerator: it.accelerator, enabled: it.enabled !== false,
            ...(typeof it.checked === 'boolean' ? {type: 'checkbox' as const, checked: it.checked} : {}),
            click: () => onAction(it.id)})),
  }));
}

/** Menu przed startem interfejsu (krótko): tylko edycja i okno, żeby skróty pól działały na macOS. */
export function startTemplate(mac: boolean): Template[] {
  return mac ? [{role: 'appMenu'}, {role: 'editMenu'}, {role: 'windowMenu'}] : [];
}
