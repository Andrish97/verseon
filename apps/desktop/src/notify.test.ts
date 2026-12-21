import {describe, expect, it, vi} from 'vitest';

vi.mock('electron', () => ({BrowserWindow: class {}, Notification: class {}}));
const {parseNotice, shouldNotify} = await import('./notify');

describe('powiadomienia systemu', () => {
  it('tylko gdy okna nie widać', () => {
    expect(shouldNotify({visible: true, minimized: false, focused: true})).toBe(false);
    expect(shouldNotify({visible: true, minimized: false, focused: false})).toBe(true);
    expect(shouldNotify({visible: true, minimized: true, focused: false})).toBe(true);
    expect(shouldNotify({visible: false, minimized: false, focused: false})).toBe(true);
    expect(shouldNotify(null)).toBe(true);
  });
  it('treść z interfejsu sprawdzona', () => {
    expect(parseNotice({title: 'Ekran 2 odłączony', body: 'Sala'})).toEqual({title: 'Ekran 2 odłączony', body: 'Sala'});
    expect(parseNotice({title: ' '})).toBeNull();
    expect(parseNotice({title: 'x'.repeat(121)})).toBeNull();
    expect(parseNotice({title: 'x', body: 5})).toBeNull();
    expect(parseNotice(null)).toBeNull();
  });
});
