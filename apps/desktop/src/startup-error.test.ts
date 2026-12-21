import {describe, expect, it} from 'vitest';
import {parseMessageBox, startupErrorHtml, startupLang} from './startup-error';

describe('okno błędu startu', () => {
  it('język z ustawień systemu, angielski poza pl i uk', () => {
    expect(startupLang('pl-PL')).toBe('pl');
    expect(startupLang('uk')).toBe('uk');
    expect(startupLang('de-DE')).toBe('en');
  });
  it('szczegóły błędu jako tekst, bez skryptów', () => {
    const html = startupErrorHtml('pl', '<script>alert(1)</script> & "x"');
    expect(html).toContain('&#60;script&#62;alert(1)&#60;/script&#62; &#38; &#34;x&#34;');
    expect(html).not.toContain('<script>');
    expect(html).toContain("default-src 'none'");
    expect(html).toContain('href="#retry"');
  });
  it('okienko z interfejsu: tylko znane rodzaje i krótkie napisy', () => {
    expect(parseMessageBox({kind: 'confirm', title: 'Usunąć?', ok: 'Tak', cancel: 'Nie', danger: true})).toEqual({kind: 'confirm', title: 'Usunąć?', text: undefined, ok: 'Tak', cancel: 'Nie', danger: true});
    expect(parseMessageBox({kind: 'alert', title: 'Gotowe', ok: 'OK', cancel: 'x'})).toMatchObject({cancel: undefined, danger: false});
    expect(parseMessageBox({kind: 'confirm', title: 'Bez anuluj', ok: 'Tak'})).toBeNull();
    expect(parseMessageBox({kind: 'prompt', title: 'x', ok: 'OK'})).toBeNull();
    expect(parseMessageBox({kind: 'alert', title: 'x'.repeat(201), ok: 'OK'})).toBeNull();
    expect(parseMessageBox('alert')).toBeNull();
  });
});
