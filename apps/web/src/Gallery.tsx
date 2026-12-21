import {useState} from 'react';
import type {MessageKey} from '@verseon/i18n';
import {SAMPLE_OUTPUTS} from '@verseon/core';
import {ActionButton, Brand, Button, FileDrop, NumberField, type PickedFile, actionMenuItems, useActionShortcuts, useContextMenu, type Action, Checkbox, Drawer, EmptyState, Field, Menu, Modal, OutputCard, SearchField, Select, TabsCard, ToggleGroup, WindowGuard, useDialogs, useI18n, useToast} from '@verseon/shared-ui';

/** Galeria komponentów (#/ui): podgląd na żywo, sceny zrzutów i testy e2e działania. */
export function Gallery() {
  const {t} = useI18n();
  const dialogs = useDialogs();
  const toast = useToast();
  const [kind, setKind] = useState('songs');
  const [view, setView] = useState('list');
  const [tab, setTab] = useState('buttons');
  const [query, setQuery] = useState('');
  const [name, setName] = useState('');
  const [check, setCheck] = useState(true);
  const [count, setCount] = useState(3);
  const [picked, setPicked] = useState<PickedFile[]>([]);
  const [modal, setModal] = useState<null | 'plain' | 'sheet'>(null);
  const [drawer, setDrawer] = useState(false);
  const [guard, setGuard] = useState(false);
  const [result, setResult] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [saving, setSaving] = useState<'' | 'busy' | 'saved'>('');
  const [copying, setCopying] = useState(false);
  const save = () => { setSaving('busy'); setTimeout(() => setSaving('saved'), 700); setTimeout(() => setSaving(''), 2200); };
  const copy = () => { setCopying(true); setTimeout(() => setCopying(false), 500); };
  const options = [{value: 'songs', label: t('gallery.option1')}, {value: 'verses', label: t('gallery.option2')}, {value: 'notices', label: t('gallery.option3'), dirty: true}];
  const items = options.filter(o => o.label.toLowerCase().includes(query.toLowerCase()));

  if (guard) return <WindowGuard rule={{minWidth: 100000}} onBack={() => setGuard(false)}><div /></WindowGuard>;
  return (
    <main className="wrap app-main gallery" data-testid="gallery">
      <h1 className="app-title">{t('gallery.title')}</h1>
      <TabsCard label={t('gallery.title')} value={tab} onChange={setTab} testId="gallery-tabs" className="gallery-card"
        items={[{id: 'buttons', label: t('gallery.buttons')}, {id: 'fields', label: t('gallery.fields')}, {id: 'choices', label: t('gallery.choices')}, {id: 'windows', label: t('gallery.windows')}, {id: 'actions', label: t('gallery.actions')}, {id: 'outputs', label: t('gallery.outputs')}]}>

      <section className="gallery-panel" hidden={tab !== 'buttons'} data-testid="gallery-buttons">
        <div className="btn-group">
          <Button icon="save" kind="gold">{t('gallery.save')}</Button>
          <Button icon="pencil">{t('gallery.edit')}</Button>
          <Button icon="trash" kind="danger">{t('gallery.delete')}</Button>
          <Button icon="copy" size="sm" title={t('gallery.copy')} />
          <Button icon="save" busy>{t('ui.busy')}</Button>
          <Button disabled>{t('gallery.save')}</Button>
          <Menu label={t('ui.menu')} testId="gallery-menu" onSelect={id => setResult(id)}
            items={[{id: 'edit', label: t('gallery.edit'), icon: 'pencil'}, {id: 'copy', label: t('gallery.copy'), icon: 'copy'}, {id: 'delete', label: t('gallery.delete'), icon: 'trash', danger: true}]} />
        </div>
        <div className="gallery-row" data-testid="gallery-anim" aria-label={t('gallery.anim.title')}>
          <Button icon="hamburger" size="sm" title={t('gallery.anim.menu')} aria-expanded={menuOpen} onClick={() => setMenuOpen(v => !v)} />
          <Button icon="eye" size="sm" title={t('gallery.anim.password')} aria-pressed={shown} onClick={() => setShown(v => !v)} />
          <Button icon="save" kind="gold" busy={saving === 'busy'} data-icon-state={saving === 'saved' ? 'saved' : undefined} onClick={save} data-testid="anim-save">{t('gallery.save')}</Button>
          <Button icon="copy" busy={copying} onClick={copy}>{t('gallery.copy')}</Button>
          <Button icon="coffee" kind="plain">{t('gallery.anim.coffee')}</Button>
        </div>
        <p className="gallery-marks" data-testid="gallery-marks">
          <Brand /> <span className="badge">3</span> <span className="badge">12</span> <span className="badge badge--muted">128</span>
          {' '}<span className="tag">Tag</span> <span className="tag tag--gold">Wersety</span> <span className="tag tag--ok tag--upper">ok</span>
        </p>
      </section>

      <section className="gallery-panel" hidden={tab !== 'fields'} data-testid="gallery-fields">
        <Field label={t('gallery.name')} hint={t('gallery.name.hint')} error={name ? undefined : t('gallery.name.error')}>
          {({id, describedBy, invalid}) => <input id={id} className="inp" value={name} aria-describedby={describedBy} aria-invalid={invalid} onChange={e => setName(e.target.value)} />}
        </Field>
        <NumberField value={count} onChange={setCount} min={0} max={20} label={t('gallery.number')} testId="gallery-number" />
        <FileDrop files={picked} max={3} testId="gallery-files"
          onFiles={list => setPicked(prev => [...prev, ...list.map(f => ({id: `${f.name}-${f.size}-${prev.length}`, name: f.name, size: f.size}))].slice(0, 3))}
          onRemove={id => setPicked(prev => prev.filter(f => f.id !== id))} />
        <SearchField value={query} onChange={setQuery} testId="gallery-search" />
        {items.length ? <ul className="display-list" data-testid="gallery-results">{items.map(i => <li key={i.value}>{i.label}</li>)}</ul> : <EmptyState />}
      </section>

      <section className="gallery-panel" hidden={tab !== 'choices'} data-testid="gallery-choices">
        <Select label={t('gallery.choices')} value={kind} onChange={setKind} options={options} testId="gallery-select" />
        <ToggleGroup label={t('gallery.choices')} value={view} onChange={setView} testId="gallery-toggle"
          options={[{value: 'list', label: t('gallery.option1'), icon: 'folder'}, {value: 'grid', label: t('gallery.option2'), icon: 'categories'}]} />
        <Checkbox checked={check} onChange={setCheck} label={t('gallery.checkbox')} hint={t('gallery.checkboxHint')} />
      </section>

      <section className="gallery-panel" hidden={tab !== 'windows'} data-testid="gallery-windows">
        <div className="gallery-row">
          <Button onClick={() => setModal('plain')} data-testid="open-modal">{t('gallery.openModal')}</Button>
          <Button onClick={() => setModal('sheet')} data-testid="open-sheet">{t('gallery.openSheet')}</Button>
          <Button onClick={async () => setResult(String(await dialogs.confirm({danger: true})))} data-testid="open-confirm">{t('gallery.confirm')}</Button>
          <Button onClick={() => toast(t('gallery.toastText'))} data-testid="open-toast">{t('gallery.toast')}</Button>
          <Button onClick={() => toast(t('gallery.toastInfo'), 'info')} data-testid="open-toast-info">{t('gallery.toastInfoBtn')}</Button>
          <Button onClick={() => toast(t('gallery.toastError'), 'error')} data-testid="open-toast-error">{t('gallery.toastError')}</Button>
          <Button onClick={() => setDrawer(true)} data-testid="open-drawer">{t('gallery.drawer')}</Button>
          <Button onClick={() => setGuard(true)} data-testid="open-guard">{t('gallery.guard')}</Button>
        </div>
      </section>
      <section className="gallery-panel" hidden={tab !== 'actions'} data-testid="gallery-actions">
        <ActionsDemo active={tab === 'actions'} onResult={setResult} />
      </section>
      <section className="gallery-panel" hidden={tab !== 'outputs'} data-testid="gallery-outputs">
        {/* Karta wyjścia (ADR-016) we wszystkich stanach, na danych testowych; w kolumnie aplikacji ta sama karta. */}
        <div className="output-list gallery-outputs">{SAMPLE_OUTPUTS.map(o => <OutputCard key={o.id} output={o.transports.length ? o : {...o, state: 'disconnected'}} />)}</div>
      </section>
      </TabsCard>
      <p className="hint" data-testid="gallery-result">{result}</p>

      <Modal open={modal === 'plain'} title={t('gallery.openModal')} text={t('ui.confirm.text')} onClose={v => { setModal(null); setResult(String(v)); }} testId="gallery-modal"
        actions={[{value: 'cancel', label: t('ui.cancel'), icon: 'close'}, {value: 'ok', label: t('gallery.save'), icon: 'check', kind: 'gold'}]} />
      <Modal open={modal === 'sheet'} sheet="fit" title={t('gallery.openSheet')} onClose={v => { setModal(null); setResult(String(v)); }} testId="gallery-sheet"
        actions={[{value: 'cancel', label: t('ui.cancel'), icon: 'close'}, {value: 'ok', label: t('gallery.save'), icon: 'check', kind: 'gold', run: () => (name.trim() ? true : t('gallery.name.error'))}]}>
        <Field label={t('gallery.name')}>{({id}) => <input id={id} className="inp" value={name} onChange={e => setName(e.target.value)} data-autofocus />}</Field>
      </Modal>
      <Drawer open={drawer} onClose={() => setDrawer(false)} label={t('gallery.drawer')}>
        <div className="choice-list"><Button icon="close" onClick={() => setDrawer(false)}>{t('ui.close')}</Button></div>
      </Drawer>
    </main>
  );
}

/** Stan pokazu rejestru akcji: lista pieśni z zaznaczeniem. */
interface DemoCtx {selected: string | null; select: (id: string | null) => void; say: (text: string) => void}
const DEMO_ITEMS = ['gallery.option1', 'gallery.option2', 'gallery.option3'] as const satisfies readonly MessageKey[];
const needOne = (c: DemoCtx) => (c.selected ? true : 'gallery.selectOne' as const);

/** Rejestr akcji pokazu: jeden wpis daje przycisk, pozycję menu, skrót i podpowiedź. */
const DEMO_ACTIONS: Action<DemoCtx>[] = [
  {id: 'demo.edit', label: 'gallery.edit', hint: 'gallery.editHint', icon: 'pencil', shortcut: {key: 'F2'}, menu: ['item'], group: 'edit', enabled: needOne, run: c => c.say('edit:' + c.selected)},
  {id: 'demo.duplicate', label: 'gallery.duplicate', icon: 'duplicate', shortcut: {key: 'KeyD', mod: true}, menu: ['item'], group: 'edit', enabled: needOne, run: c => c.say('duplicate:' + c.selected)},
  {id: 'demo.selectAll', label: 'gallery.selectAll', icon: 'select-all', shortcut: {key: 'KeyA', mod: true, shift: true}, menu: ['list'], group: 'select', run: c => c.say('selectAll')},
  {id: 'demo.delete', label: 'gallery.delete', icon: 'trash', danger: true, shortcut: {key: 'Delete'}, menu: ['item'], group: 'danger', enabled: needOne, run: c => { c.say('delete:' + c.selected); c.select(null); }},
];

function ActionsDemo({active, onResult}: {active: boolean; onResult: (r: string) => void}) {
  const {t} = useI18n();
  const [selected, setSelected] = useState<string | null>(null);
  const ctx: DemoCtx = {selected, select: setSelected, say: onResult};
  useActionShortcuts(DEMO_ACTIONS, () => ctx, active);
  // Prawy klik na niezaznaczonym wierszu najpierw go zaznacza (jak w Eksploratorze), menu dostaje nowy stan.
  const listMenu = useContextMenu<HTMLUListElement>(({target}) => {
    const row = target.closest<HTMLElement>('[data-item]')?.dataset.item ?? null;
    if (row) setSelected(row);
    return actionMenuItems(DEMO_ACTIONS, row ? 'item' : 'list', {...ctx, selected: row ?? selected}, t);
  });
  return (
    <>
      <div className="gallery-row" role="toolbar" aria-label={t('gallery.actions')} data-testid="demo-toolbar">
        {DEMO_ACTIONS.map(a => <ActionButton key={a.id} action={a} ctx={ctx} />)}
      </div>
      <p className="hint">{t('gallery.ctxHint')}</p>
      <ul ref={listMenu} className="choice-list demo-list" data-testid="demo-list">
        {DEMO_ITEMS.map(k => (
          <li key={k}><button type="button" className={'btn demo-row' + (selected === k ? ' is-selected' : '')} aria-pressed={selected === k} data-item={k}
            onClick={() => setSelected(k)}>{t(k)}</button></li>
        ))}
      </ul>
      <div className="gallery-row" data-testid="demo-tips">
        <Button size="sm" title={t('gallery.tipPlain')}>{t('gallery.tipPlain')}</Button>
        <button type="button" className="btn sm" data-tooltip={t('gallery.save')} data-tooltip-kbd="Ctrl+S">{t('gallery.tipKbd')}</button>
        <button type="button" className="btn sm" data-tooltip={t('gallery.tipDesc')} data-tooltip-desc={t('gallery.tipDescText')}>{t('gallery.tipDesc')}</button>
      </div>
      <input className="inp" aria-label={t('gallery.name')} defaultValue={t('gallery.option1')} data-testid="demo-input" />
      <a href="#/ui" className="gold" data-testid="demo-link">{t('gallery.link')}</a>
    </>
  );
}
