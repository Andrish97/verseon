import {useEffect} from 'react';
import {editable} from './keyboard';

// Bez natywnego przeciągania (ADR-009): przeglądarka nie pokazuje półprzezroczystej kopii linku ani obrazka,
// w desktopie nic nie wychodzi z aplikacji do innych programów, a upuszczony plik lub link nie zmienia strony.
// Własne przeciąganie zaznacza element `draggable="true"`, a miejsce upuszczania `data-drop`.
// W polach tekstowych przeciąganie zaznaczonego tekstu zostaje.
const allowedDrag = (t: EventTarget | null) => t instanceof Element && (editable(t) || !!t.closest('[draggable="true"]'));
const allowedDrop = (t: EventTarget | null) => t instanceof Element && (editable(t) || !!t.closest('[data-drop]'));

export function useNoNativeDrag() {
  useEffect(() => {
    const onStart = (e: DragEvent) => { if (!allowedDrag(e.target)) e.preventDefault(); };
    const onOver = (e: DragEvent) => {
      if (allowedDrop(e.target)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
    };
    const onDrop = (e: DragEvent) => { if (!allowedDrop(e.target)) e.preventDefault(); };
    document.addEventListener('dragstart', onStart);
    document.addEventListener('dragover', onOver);
    document.addEventListener('drop', onDrop);
    return () => {
      document.removeEventListener('dragstart', onStart);
      document.removeEventListener('dragover', onOver);
      document.removeEventListener('drop', onDrop);
    };
  }, []);
}
