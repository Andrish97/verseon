import {test, expect, type Page} from '@playwright/test';

// Działanie komponentów @verseon/shared-ui na galerii (#/ui).
test.beforeEach(async ({page}) => {
  await page.route(url => !['127.0.0.1', 'localhost'].includes(url.hostname), route => route.abort());
  await page.addInitScript(() => localStorage.setItem('verseon.session', JSON.stringify({access_token: 'at', refresh_token: 'rt', expires_at: 4102444800})));
  await page.goto('/pl/app/#/ui');
  await expect(page.getByTestId('gallery')).toBeVisible();
});
const tab = (page: Page, name: string) => page.getByTestId('gallery-tabs').getByRole('tab', {name}).click();

test('zakładki: klik i strzałki', async ({page}) => {
  const tabs = page.getByTestId('gallery-tabs');
  await tabs.getByRole('tab', {name: 'Przyciski'}).focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.getByRole('tab', {name: 'Pola i wyszukiwanie'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('gallery-fields')).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.getByTestId('gallery-outputs')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByTestId('gallery-actions')).toBeVisible();
});

test('lista rozwijana: mysz, klawiatura, Escape', async ({page}) => {
  await tab(page, 'Wybór');
  const select = page.getByTestId('gallery-select');
  const btn = select.locator('.ui-select-btn');
  await btn.click();
  await expect(select.getByRole('listbox')).toBeVisible();
  await select.getByRole('option', {name: 'Wersety'}).click();
  await expect(btn).toHaveText(/Wersety/);
  await expect(btn).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(btn).toHaveText(/Ogłoszenia/);
  await btn.click();
  await page.keyboard.press('Escape');
  await expect(select.getByRole('listbox')).toBeHidden();
  await expect(btn).toBeFocused();
});

test('pole liczbowe: przyciski, klawiatura, wpisywanie i granice', async ({page}) => {
  await tab(page, 'Pola i wyszukiwanie');
  const field = page.getByTestId('gallery-number');
  const input = field.getByRole('spinbutton', {name: 'Liczba wersetów na slajdzie'});
  await expect(input).toHaveValue('3');
  await field.getByRole('button', {name: 'Więcej'}).click();
  await expect(input).toHaveValue('4');
  await input.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(input).toHaveValue('2');
  await page.keyboard.press('PageUp');
  await expect(input).toHaveValue('12');
  await page.keyboard.press('Home');
  await expect(input).toHaveValue('0');
  await expect(field.getByRole('button', {name: 'Mniej'})).toBeDisabled();
  await input.fill('9x9');
  await expect(input).toHaveValue('99');
  await input.blur();
  await expect(input).toHaveValue('20');
  await expect(input).toHaveAttribute('aria-valuenow', '20');
});

test('przełącznik i pole wyboru', async ({page}) => {
  await tab(page, 'Wybór');
  const toggle = page.getByTestId('gallery-toggle');
  await toggle.getByText('Wersety').click();
  await expect(toggle).toHaveAttribute('data-value', 'grid');
  const box = page.getByRole('checkbox', {name: 'Pokaż numery wersetów'});
  await expect(box).toBeChecked();
  await box.click();
  await expect(box).not.toBeChecked();
});

test('wyszukiwanie filtruje i czyści się', async ({page}) => {
  await tab(page, 'Pola i wyszukiwanie');
  const search = page.getByTestId('gallery-search').getByRole('searchbox');
  await search.fill('wer');
  await expect(page.getByTestId('gallery-results').locator('li')).toHaveText(['Wersety']);
  await search.fill('xyz');
  await expect(page.locator('.empty-state')).toHaveText('Brak elementów');
  await page.getByRole('button', {name: 'Wyczyść wyszukiwanie'}).click();
  await expect(search).toHaveValue('');
  await expect(search).toBeFocused();
});

test('okno: fokus, Escape, tło, przyciski', async ({page}) => {
  await tab(page, 'Okna i komunikaty');
  const opener = page.getByTestId('open-modal');
  await opener.click();
  const modal = page.getByTestId('gallery-modal');
  await expect(modal.getByRole('dialog')).toBeVisible();
  await expect(modal.getByRole('button', {name: 'Zapisz'})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.getByTestId('gallery-result')).toHaveText('null');
  await opener.click();
  await expect(modal.getByRole('dialog')).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(modal).toBeHidden();
  await opener.click();
  await modal.getByRole('button', {name: 'Zapisz'}).click();
  await expect(page.getByTestId('gallery-result')).toHaveText('ok');
});

test('okno z zapisem zostaje przy błędzie', async ({page}) => {
  await tab(page, 'Okna i komunikaty');
  await page.getByTestId('open-sheet').click();
  const sheet = page.getByTestId('gallery-sheet');
  await sheet.getByRole('button', {name: 'Zapisz'}).click();
  await expect(sheet.getByRole('alert')).toHaveText('Nazwa jest wymagana');
  await sheet.getByLabel('Nazwa').fill('Kolęda');
  await sheet.getByRole('button', {name: 'Zapisz'}).click();
  await expect(sheet).toBeHidden();
});

test('potwierdzenie z kodu zwraca wybór', async ({page}) => {
  await tab(page, 'Okna i komunikaty');
  await page.getByTestId('open-confirm').click();
  await page.getByTestId('dialog').getByRole('button', {name: 'Tak'}).click();
  await expect(page.getByTestId('gallery-result')).toHaveText('true');
  await page.getByTestId('open-confirm').click();
  await page.getByTestId('dialog').getByRole('button', {name: 'Nie'}).click();
  await expect(page.getByTestId('gallery-result')).toHaveText('false');
});

test('komunikat znika sam, błąd zostaje do kliknięcia', async ({page}) => {
  await tab(page, 'Okna i komunikaty');
  await page.getByTestId('open-toast').click();
  const toast = page.getByTestId('toast');
  await expect(toast).toHaveClass(/show/);
  await expect(toast).toHaveAttribute('role', 'status');
  await expect(toast).toHaveAttribute('data-kind', 'ok');
  await expect(toast.locator('.app-toast-icon .ico')).toHaveCount(1);
  await expect(toast).not.toHaveClass(/show/, {timeout: 5000});
  await page.getByTestId('open-toast-error').click();
  await expect(toast).toHaveAttribute('role', 'alert');
  await page.waitForTimeout(3500);
  await expect(toast).toHaveClass(/show/);
  await toast.getByRole('button', {name: 'Zamknij'}).click();
  await expect(toast).not.toHaveClass(/show/);
});

test('menu: klawiatura i wybór', async ({page}) => {
  const btn = page.getByTestId('gallery-menu');
  await btn.click();
  await expect(page.getByRole('menu')).toBeVisible();
  await expect(page.getByRole('menuitem', {name: 'Edytuj'})).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('gallery-result')).toHaveText('copy');
  await expect(btn).toBeFocused();
});

test('kontrola rozmiaru okna blokuje i wraca', async ({page}) => {
  await tab(page, 'Okna i komunikaty');
  await page.getByTestId('open-guard').click();
  const guard = page.getByTestId('window-guard');
  await expect(guard.getByRole('alertdialog')).toContainText('Wymagany większy ekran');
  await guard.getByRole('button', {name: 'Wróć'}).click();
  await expect(page.getByTestId('gallery')).toBeVisible();
});

test('podpowiedź z title', async ({page}) => {
  await page.getByTestId('gallery-buttons').locator('.btn-group').getByRole('button', {name: 'Kopiuj'}).hover();
  await expect(page.locator('.app-tooltip')).toHaveText('Kopiuj');
});

test('podpowiedzi w trzech odmianach: nazwa, skrót, opis', async ({page}) => {
  await tab(page, 'Menu i skróty');
  const tip = page.locator('.app-tooltip');
  const tips = page.getByTestId('demo-tips');
  await tips.getByRole('button', {name: 'Sama nazwa'}).hover();
  await expect(tip.locator('.tip-title')).toHaveText('Sama nazwa');
  await expect(tip.locator('.tip-kbd, .tip-desc')).toHaveCount(0);
  await tips.getByRole('button', {name: 'Nazwa ze skrótem'}).hover();
  await expect(tip.locator('.tip-kbd')).toHaveText('Ctrl+S');
  await tips.getByRole('button', {name: 'Nazwa z opisem'}).hover();
  await expect(tip.locator('.tip-desc')).toContainText('Druga linia');
  // Przycisk z rejestru: skrót i powód niedostępności.
  await page.getByTestId('demo-toolbar').getByRole('button', {name: 'Edytuj'}).hover();
  await expect(tip.locator('.tip-kbd')).toHaveText('F2');
  await expect(tip.locator('.tip-desc')).toHaveText('Najpierw zaznacz pieśń');
});

test('rejestr akcji: przycisk i skrót robią to samo, niedostępne nic nie robią', async ({page}) => {
  await tab(page, 'Menu i skróty');
  const result = page.getByTestId('gallery-result');
  await page.keyboard.press('F2');
  await expect(result).toHaveText('');
  await page.getByTestId('demo-list').getByRole('button', {name: 'Wersety'}).click();
  await page.keyboard.press('F2');
  await expect(result).toHaveText('edit:gallery.option2');
  await page.getByTestId('demo-toolbar').getByRole('button', {name: 'Duplikuj'}).click();
  await expect(result).toHaveText('duplicate:gallery.option2');
  await page.keyboard.press('Control+KeyD');
  await expect(result).toHaveText('duplicate:gallery.option2');
});

test('menu kontekstowe: prawy przycisk zaznacza wiersz, skróty, separatory, Escape', async ({page}) => {
  await tab(page, 'Menu i skróty');
  await page.getByTestId('demo-list').getByRole('button', {name: 'Ogłoszenia'}).click({button: 'right'});
  const menu = page.getByTestId('context-menu');
  await expect(menu).toBeVisible();
  await expect(page.getByTestId('demo-list').getByRole('button', {name: 'Ogłoszenia'})).toHaveAttribute('aria-pressed', 'true');
  await expect(menu.getByRole('menuitem')).toHaveText([/Edytuj\s*F2/, /Duplikuj\s*Ctrl\+D/, /Usuń\s*Delete/]);
  await expect(menu.getByRole('separator')).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await expect(menu.getByRole('menuitem', {name: /Edytuj/})).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  // Tło listy: inne pozycje; wybór myszą wykonuje akcję.
  const box = (await page.getByTestId('demo-list').boundingBox())!;
  await page.mouse.click(box.x + 40, box.y + box.height - 10, {button: 'right'});
  await menu.getByRole('menuitem', {name: /Zaznacz wszystko/}).click();
  await expect(page.getByTestId('gallery-result')).toHaveText('selectAll');
  await expect(menu).toBeHidden();
});

test('menu kontekstowe z klawiatury: Shift+F10 przy elemencie z fokusem, fokus wraca', async ({page}) => {
  await tab(page, 'Menu i skróty');
  const row = page.getByTestId('demo-list').getByRole('button', {name: 'Pieśni'});
  await row.focus();
  await page.keyboard.press('Shift+F10');
  const menu = page.getByTestId('context-menu');
  await expect(menu.getByRole('menuitem', {name: /Edytuj/})).toBeFocused();
  const r = (await row.boundingBox())!, m = (await menu.boundingBox())!;
  expect(Math.abs(m.y - (r.y + r.height))).toBeLessThan(10);
  await page.keyboard.press('End');
  await expect(menu.getByRole('menuitem', {name: /Usuń/})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('gallery-result')).toHaveText('delete:gallery.option1');
  await row.focus();
  await page.keyboard.press('Shift+F10');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(row).toBeFocused();
});

test('menu kontekstowe: pole tekstowe, link, puste miejsce bez menu, menu przy krawędzi okna', async ({page}) => {
  await tab(page, 'Menu i skróty');
  const menu = page.getByTestId('context-menu');
  const input = page.getByTestId('demo-input');
  await input.click({button: 'right'});
  await expect(menu.getByRole('menuitem')).toHaveText([/Wytnij/, /Kopiuj/, /Wklej/, /Zaznacz wszystko/]);
  await expect(menu.getByRole('menuitem', {name: /Wytnij/})).toHaveAttribute('aria-disabled', 'true');
  await menu.getByRole('menuitem', {name: /Zaznacz wszystko/}).click();
  expect(await input.evaluate((el: HTMLInputElement) => el.selectionEnd! - el.selectionStart!)).toBe('Pieśni'.length);
  // Pole bez API zaznaczenia (email): zostaje menu przeglądarki, nasze się nie otwiera.
  await page.evaluate(() => { const i = document.querySelector<HTMLInputElement>('[data-testid="demo-input"]')!; i.type = 'email'; });
  await input.click({button: 'right'});
  await expect(menu).toBeHidden();
  await page.evaluate(() => { const i = document.querySelector<HTMLInputElement>('[data-testid="demo-input"]')!; i.type = 'text'; });
  await page.getByTestId('demo-link').click({button: 'right'});
  await expect(menu.getByRole('menuitem')).toHaveText([/Otwórz/, /Kopiuj link/]);
  await page.keyboard.press('Escape');
  await page.getByRole('heading', {name: 'Komponenty interfejsu'}).click({button: 'right'});
  await expect(menu).toBeHidden();
  const view = page.viewportSize()!;
  await page.getByTestId('demo-list').getByRole('button', {name: 'Pieśni'}).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  const row = (await page.getByTestId('demo-list').getByRole('button', {name: 'Pieśni'}).boundingBox())!;
  await page.mouse.click(Math.min(view.width - 3, row.x + row.width - 2), row.y + 4, {button: 'right'});
  const m = (await menu.boundingBox())!;
  expect(m.x + m.width).toBeLessThanOrEqual(view.width - 8 + 0.5);
});

test.describe('dotyk', () => {
  test.use({hasTouch: true, viewport: {width: 1180, height: 820}}); // tablet: telefon blokuje aplikację
  test('przytrzymanie otwiera menu od dołu, krótkie stuknięcie nie, ruch anuluje', async ({page}) => {
    await tab(page, 'Menu i skróty');
    const row = page.getByTestId('demo-list').getByRole('button', {name: 'Wersety'});
    const b = (await row.boundingBox())!;
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    const touch = async (type: string, px: number, py: number) => page.evaluate(([type, px, py]) => {
      const el = document.elementFromPoint(px as number, py as number)!;
      el.dispatchEvent(new PointerEvent(type as string, {bubbles: true, cancelable: true, pointerType: 'touch', isPrimary: true, pointerId: 7, clientX: px as number, clientY: py as number}));
    }, [type, px, py] as const);
    await touch('pointerdown', x, y);
    await touch('pointermove', x + 20, y);
    await page.waitForTimeout(700);
    await touch('pointerup', x + 20, y);
    const menu = page.getByTestId('context-menu');
    await expect(menu).toBeHidden();
    await touch('pointerdown', x, y);
    await page.waitForTimeout(700);
    await expect(menu).toBeVisible();
    await expect(menu).toHaveClass(/is-sheet/);
    await expect(row).toHaveAttribute('aria-pressed', 'true');
    await touch('pointerup', x, y);
    await expect(menu.locator('.cm-kbd').first()).toBeHidden();
    await menu.getByRole('menuitem', {name: /Duplikuj/}).click();
    await expect(page.getByTestId('gallery-result')).toHaveText('duplicate:gallery.option2');
  });
});

for (const width of [800, 1400]) {
  test(`panel boczny nad treścią (${width} px): Escape i tło zamykają`, async ({page}) => {
    await page.setViewportSize({width, height: 900});
    await tab(page, 'Okna i komunikaty');
    const drawer = page.getByTestId('drawer');
    await page.getByTestId('open-drawer').click();
    await expect(drawer).toHaveClass(/is-open/);
    await expect(drawer).toHaveCSS('position', 'fixed');
    await expect.poll(async () => {
      const box = await drawer.boundingBox();
      return box && [Math.round(box.x + box.width), Math.round(box.height)];
    }).toEqual([width, 900]);
    await page.keyboard.press('Escape');
    await expect(drawer).not.toHaveClass(/is-open/);
    await expect(drawer).toBeHidden();
    await page.getByTestId('open-drawer').click();
    await page.locator('.drawer-scrim.is-open').click({position: {x: 10, y: 450}});
    await expect(drawer).toBeHidden();
  });
}

test('bez natywnego przeciągania: link i upuszczenie na stronę zablokowane, pole tekstowe działa', async ({page}) => {
  await tab(page, 'Menu i skróty');
  const prevented = (id: string, type: string) => page.getByTestId(id).evaluate((el, type) => {
    const e = new DragEvent(type, {bubbles: true, cancelable: true, dataTransfer: new DataTransfer()});
    el.dispatchEvent(e);
    return e.defaultPrevented;
  }, type);
  expect(await prevented('demo-link', 'dragstart')).toBe(true);
  expect(await prevented('demo-input', 'dragstart')).toBe(false);
  expect(await prevented('gallery-actions', 'drop')).toBe(true);
  expect(await prevented('demo-input', 'drop')).toBe(false);
});

test('dodawanie plików: przycisk z oknem systemu, upuszczenie, lista z rozmiarem, usuwanie, limit', async ({page}) => {
  await tab(page, 'Pola i wyszukiwanie');
  const box = page.getByTestId('gallery-files');
  await expect(box.getByRole('button', {name: 'Dodaj plik'})).toBeVisible();
  await expect(box).toContainText('albo upuść je tutaj');
  await box.getByTestId('gallery-files-input').setInputFiles([{name: 'pieśń.txt', mimeType: 'text/plain', buffer: Buffer.alloc(2048)}]);
  await expect(box.getByRole('listitem')).toHaveText([/pieśń\.txt\s*2 kB/]);
  // Upuszczenie: złota ramka nad polem, potem plik na liście.
  const drop = async (type: string, name?: string) => box.evaluate((el, [type, name]) => {
    const dt = new DataTransfer();
    if (name) dt.items.add(new File(['x'.repeat(3 * 1024 * 1024)], name));
    const zone = el.querySelector('.file-drop-zone')!;
    const e = new DragEvent(type, {bubbles: true, cancelable: true, dataTransfer: dt});
    zone.dispatchEvent(e);
    return e.defaultPrevented;
  }, [type, name] as const);
  expect(await drop('dragenter', 'x')).toBe(true);
  await expect(box).toHaveAttribute('data-over', 'true');
  expect(await drop('drop', 'nagranie.mp3')).toBe(true);
  await expect(box).not.toHaveAttribute('data-over');
  await expect(box.getByRole('listitem')).toHaveCount(2);
  await expect(box.getByRole('listitem').nth(1)).toContainText(/nagranie\.mp3\s*3 MB/);
  await box.getByRole('button', {name: 'Usuń pieśń.txt'}).click();
  await expect(box.getByRole('listitem')).toHaveText([/nagranie\.mp3/]);
  // Limit 3: po trzecim pliku pole znika.
  await box.getByTestId('gallery-files-input').setInputFiles([{name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('a')}, {name: 'b.txt', mimeType: 'text/plain', buffer: Buffer.from('b')}]);
  await expect(box.getByRole('listitem')).toHaveCount(3);
  await expect(box.getByRole('button', {name: 'Dodaj plik'})).toHaveCount(0);
  // Pełna lista: upuszczony plik nie trafia na listę, a przeglądarka go nie otwiera.
  const full = await box.evaluate(el => {
    const dt = new DataTransfer();
    dt.items.add(new File(['x'], 'czwarty.txt'));
    const e = new DragEvent('drop', {bubbles: true, cancelable: true, dataTransfer: dt});
    el.querySelector('.file-list')!.dispatchEvent(e);
    return e.defaultPrevented;
  });
  expect(full).toBe(true);
  await expect(box.getByRole('listitem')).toHaveCount(3);
});

test('ikony z animacją: części i stany z rodzica', async ({page}) => {
  const row = page.getByTestId('gallery-anim');
  await expect(row.locator('svg[data-icon-animation]')).toHaveCount(5);
  const menu = row.locator('button').first();
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  const save = page.getByTestId('anim-save');
  await save.click();
  await expect(save).toHaveAttribute('aria-busy', 'true');
  await expect(save).toHaveAttribute('data-icon-state', 'saved');
  await expect(save.locator('[data-icon-part="check"]')).toHaveCSS('opacity', '1');
  await expect(row.locator('svg[data-icon-animation="steam"]')).toHaveAttribute('data-icon-running', '');
});
