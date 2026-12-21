import {useRef, useState, type DragEvent} from 'react';
import {Button} from './controls';
import {useI18n} from './i18n';
import {Icon} from './icon';

export interface PickedFile {id: string; name: string; size?: number; busy?: boolean}

/** Rozmiar pliku dla człowieka: B, kB, MB, GB (jedno miejsce po przecinku poniżej 10 jednostek). */
export function formatSize(bytes: number, lang = 'pl'): string {
  const units = ['B', 'kB', 'MB', 'GB'];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  const digits = i === 0 || v >= 10 ? 0 : 1;
  return `${v.toLocaleString(lang, {maximumFractionDigits: digits})} ${units[i]}`;
}

/**
 * Dodawanie plików (ADR-009): okno wyboru plików otwiera system, wszystko wokół jest nasze. Przycisk „Dodaj plik”,
 * pole do upuszczenia plików (złota ramka przy przeciąganiu, `data-drop`) i lista wybranych z rozmiarem i X.
 * Bez surowego `input type=file` („Nie wybrano pliku” w języku przeglądarki).
 */
export function FileDrop({files, onFiles, onRemove, multiple = true, accept, max, busy, disabled, label, hint, testId}: {
  files: PickedFile[];
  onFiles: (files: File[]) => void;
  onRemove: (id: string) => void;
  multiple?: boolean;
  accept?: string;
  /** Najwięcej plików; po osiągnięciu przycisk i pole znikają. */
  max?: number;
  busy?: boolean;
  disabled?: boolean;
  label?: string;
  hint?: string;
  testId?: string;
}) {
  const {t, lang} = useI18n();
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [over, setOver] = useState(false);
  const full = max !== undefined && files.length >= max;
  const take = (list: FileList | null) => {
    const picked = [...(list ?? [])];
    if (picked.length) onFiles(multiple ? picked : picked.slice(0, 1));
  };
  // Pole przyjmuje tylko pliki, gdy jest miejsce i nic się nie przesyła. Domyślne zachowanie (przejście pod upuszczony
  // link, otwarcie pliku) jest wyłączone zawsze, bo data-drop zdejmuje ochronę z useNoNativeDrag.
  const accepts = (e: DragEvent) => [...e.dataTransfer.types].includes('Files') && !disabled && !full && !busy;
  const onEnter = (e: DragEvent) => { e.preventDefault(); if (!accepts(e)) return; depth.current++; setOver(true); };
  const onOver = (e: DragEvent) => { e.preventDefault(); e.dataTransfer.dropEffect = accepts(e) ? 'copy' : 'none'; };
  const onLeave = () => { depth.current = Math.max(0, depth.current - 1); if (!depth.current) setOver(false); };
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    depth.current = 0;
    setOver(false);
    if (accepts(e)) take(e.dataTransfer.files);
  };
  return (
    <div className="file-drop" data-drop data-over={over || undefined} data-full={full || undefined} aria-disabled={disabled || undefined}
      onDragEnter={onEnter} onDragOver={onOver} onDragLeave={onLeave} onDrop={onDrop} data-testid={testId}>
      {files.length > 0 && (
        <ul className="file-list">
          {files.map(f => (
            <li key={f.id} className="file-item" aria-busy={f.busy || undefined}>
              <Icon name="paperclip" />
              <span className="file-name" title={f.name}>{f.name}</span>
              {f.size !== undefined && <span className="file-size">{formatSize(f.size, lang)}</span>}
              <button type="button" className="file-remove" aria-label={t('ui.file.remove', {name: f.name})} data-tooltip={t('ui.file.remove', {name: f.name})}
                disabled={disabled} onClick={() => onRemove(f.id)}><Icon name="close" /></button>
            </li>
          ))}
        </ul>
      )}
      {!full && (
        <div className="file-drop-zone">
          <Button icon="upload" size="sm" busy={busy} disabled={disabled} onClick={() => input.current?.click()}>{label ?? t('ui.file.add')}</Button>
          <span className="file-drop-hint">{hint ?? t(multiple ? 'ui.file.dropMany' : 'ui.file.drop')}</span>
        </div>
      )}
      <input ref={input} type="file" hidden multiple={multiple} accept={accept} tabIndex={-1}
        onChange={e => { take(e.target.files); e.target.value = ''; }} data-testid={testId ? `${testId}-input` : undefined} />
    </div>
  );
}
