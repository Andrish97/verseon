import {desktop} from './env';

/**
 * Wiadomość dla prowadzącego o czymś ważnym (np. odłączony ekran lub pilot, ADR-009). W desktopie, gdy okno jest
 * schowane albo w tle, idzie jako powiadomienie systemu (kliknięcie przywraca okno); w przeciwnym razie i w web nasz dymek.
 */
export async function notifyOperator(toast: (m: string, kind?: 'ok' | 'info' | 'error') => void, title: string, body?: string, kind: 'info' | 'error' = 'info') {
  const shown = await desktop()?.notify({title, body}).catch(() => false);
  if (!shown) toast(body ? `${title}. ${body}` : title, kind);
}
