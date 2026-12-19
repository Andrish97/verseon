/* global window, document, navigator, requestAnimationFrame */
// Klawiatura ekranowa jak w poprzednim projekcie (zasady UI, ADR-014): klawiatura zasłania stronę i nie zmienia układu
// (meta viewport interactive-widget=resizes-visual). Z VirtualKeyboard API (Chrome na Androidzie) strona przejmuje widok
// i jednym płynnym ruchem stawia aktywne pole 12 px nad klawiaturą, tylko gdy klawiatura by je zasłoniła.
// Bez API (Safari) przesuwa przeglądarka. Wysokość w --keyboard-h, otwarta klawiatura: <html data-keyboard>.
const FIELD_GAP = 12;
const KEYBOARD_MIN = 120;
type VK = EventTarget & {overlaysContent: boolean; boundingRect: DOMRect};

export const editable = (el: Element | null): el is HTMLElement =>
  !!el && ((el as HTMLElement).isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)
    && !/^(button|checkbox|radio|range|color|file|submit|reset|image|hidden)$/i.test((el as HTMLInputElement).type || '')));

// Familijna, device-attrs.js: przewijamy od pola na zewnątrz, a pozostałą
// odległość pokrywamy uniesieniem okna albo zapasem pod stroną.
function resetLift() {
  for (const el of document.querySelectorAll<HTMLElement>('.keyboard-lift')) {
    el.classList.remove('keyboard-lift');
    el.style.removeProperty('--keyboard-lift');
  }
  document.documentElement.removeAttribute('data-keyboard-room');
}

export function revealAboveKeyboard(kb: number) {
  const field = document.activeElement;
  if (kb <= 0 || !editable(field) || field.closest('.keyboard-shrink')) return;
  const overlay = field.closest<HTMLElement>('.overlay');
  const bar = overlay ? overlay.querySelector('.sheet-modal-top') : document.querySelector('.topbar');
  const rect = field.getBoundingClientRect();
  let delta = Math.min(rect.bottom - (window.innerHeight - kb - FIELD_GAP),
    rect.top - (bar?.getBoundingClientRect().bottom ?? 0) - FIELD_GAP);
  for (let box = field.parentElement; box && box !== document.body && delta > 0; box = box.parentElement) {
    if (!/(auto|scroll)/.test(getComputedStyle(box).overflowY)) continue;
    const step = Math.min(delta, box.scrollHeight - box.clientHeight - box.scrollTop);
    if (step > 0) { box.scrollBy({top: step, behavior: 'smooth'}); delta -= step; }
  }
  if (delta <= 0) return;
  const locked = [document.body, document.documentElement].some(el => getComputedStyle(el).overflowY === 'hidden');
  const lift = overlay ?? (locked ? field.closest('main') : null);
  if (lift) {
    const current = parseFloat(lift.style.getPropertyValue('--keyboard-lift')) || 0;
    lift.style.setProperty('--keyboard-lift', Math.min(kb, current + delta) + 'px');
    lift.classList.add('keyboard-lift');
  } else {
    if (document.documentElement.scrollHeight - window.innerHeight - window.scrollY < delta) {
      document.documentElement.setAttribute('data-keyboard-room', '');
    }
    window.scrollBy({top: delta, behavior: 'smooth'});
  }
}

let installed = false;
/** Raz na stronę: przejęcie widoku (gdy jest API), atrybuty i odsłanianie pola. */
export function installKeyboard() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const vk = (navigator as Navigator & {virtualKeyboard?: VK}).virtualKeyboard;
  const root = document.documentElement;
  let timer = 0, movingUntil = 0, width = window.innerWidth;
  let full = window.visualViewport?.height ?? window.innerHeight;
  const apply = () => {
    const vv = window.visualViewport?.height ?? window.innerHeight;
    if (width !== window.innerWidth || !editable(document.activeElement)) full = Math.max(vv, window.innerHeight);
    width = window.innerWidth;
    const kb = vk?.overlaysContent ? Math.round(vk.boundingRect.height) : Math.max(0, Math.round(full - vv));
    const open = editable(document.activeElement) && kb > KEYBOARD_MIN;
    root.toggleAttribute('data-keyboard', open);
    root.style.setProperty('--keyboard-h', `${open ? kb : 0}px`);
    window.clearTimeout(timer);
    if (!open) { resetLift(); movingUntil = 0; }
    else if (vk?.overlaysContent) {
      timer = window.setTimeout(() => {
        revealAboveKeyboard(kb);
        movingUntil = Date.now() + 450;
      }, Math.max(0, movingUntil - Date.now()));
    }
  };
  if (vk) {
    try { vk.overlaysContent = true; } catch { /* starsza przeglądarka */ }
    vk.addEventListener('geometrychange', apply);
  }
  window.visualViewport?.addEventListener('resize', apply, {passive: true});
  document.addEventListener('focusin', () => requestAnimationFrame(apply));
  document.addEventListener('focusout', () => requestAnimationFrame(apply));
}
