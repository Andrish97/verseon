import {BrowserWindow, Notification} from 'electron';

/** Powiadomienie systemu tylko, gdy prowadzący nie widzi okna: schowane, zwinięte albo w tle (ADR-009). */
export const shouldNotify = (w: {visible: boolean; minimized: boolean; focused: boolean} | null) => !w || !w.visible || w.minimized || !w.focused;

/** Treść z interfejsu jest niezaufana: tytuł do 120 znaków, opis do 400, sam tekst. */
export function parseNotice(v: unknown): {title: string; body?: string} | null {
  if (!v || typeof v !== 'object') return null;
  const {title, body} = v as Record<string, unknown>;
  if (typeof title !== 'string' || !title.trim() || title.length > 120) return null;
  if (body !== undefined && (typeof body !== 'string' || body.length > 400)) return null;
  return {title, body};
}

/** Pokazuje powiadomienie, gdy trzeba; kliknięcie przywraca i aktywuje okno. Zwraca, czy się pokazało. */
export function notify(win: BrowserWindow | null, input: unknown): boolean {
  const n = parseNotice(input);
  if (!n) throw new Error('Nieprawidłowe powiadomienie');
  const state = win && !win.isDestroyed() ? {visible: win.isVisible(), minimized: win.isMinimized(), focused: win.isFocused()} : null;
  if (!shouldNotify(state) || !Notification.isSupported()) return false;
  const shown = new Notification({title: n.title, body: n.body ?? ''});
  shown.on('click', () => {
    if (!win || win.isDestroyed()) return;
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });
  shown.show();
  return true;
}
