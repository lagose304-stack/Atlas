import { useMemo, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Group, Layers, Lock, LockOpen, Pencil, Ungroup, X } from 'lucide-react';
import { usePuck, walkTree, type ComponentData, type Content } from '@puckeditor/core';
import { richTextToPlain } from '../domain/richText';
import { moveLayers } from '../domain/blockLayers';
import { responsiveValues } from '../domain/responsive';
import { editor2PuckConfig, setActiveAccordionIndex, setActiveTabIndex } from './Editor2Blocks';
import { groupMembers, isLayerBlocked, layerSlots, layoutOf, orderedLayers, patchLayerLayouts } from './puckLayers';
import BlockLayerActions from './BlockLayerActions';

export const EMPTY_LAYER_IDS: ReadonlySet<string> = new Set();

type Props = {
  canvasId: string;
  open: boolean;
  onToggle: (open: boolean) => void;
  checked: ReadonlySet<string>;
  onCheck: (ids: ReadonlySet<string>) => void;
  hidden: ReadonlySet<string>;
  onHide: (ids: ReadonlySet<string>) => void;
};

function layerName(item: ComponentData): string {
  const { text, label, title, alt } = item.props;
  const detail = [text, label, title, alt]
    .filter(value => typeof value === 'string')
    .map(value => richTextToPlain(value).trim())
    .find(Boolean);
  return layoutOf(item).layerName ?? detail?.slice(0, 80) ?? editor2PuckConfig.components[item.type]?.label ?? item.type;
}

function panelIndex(prop: string) {
  const match = prop.match(/^items\[(\d+)]\.content$/);
  return match ? Number(match[1]) : undefined;
}

export default function PageLayers({ canvasId, open, onToggle, checked, onCheck, hidden, onHide }: Props) {
  const { appState, selectedItem, dispatch, getItemById, getParentById, getSelectorForId } = usePuck();
  const { children, siblings, byId } = useMemo(() => layerSlots(appState.data), [appState.data]);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [name, setName] = useState('');
  const checkedIds = [...checked].filter(id => siblings.has(id));
  const first = checkedIds[0];
  const commonSlot = first && checkedIds.every(id => siblings.get(id) === siblings.get(first)) ? siblings.get(first) : undefined;
  const canMove = Boolean(commonSlot && checkedIds.every(id => !isLayerBlocked(id, getItemById, getParentById, EMPTY_LAYER_IDS)));
  const groups = new Map<string, number>();
  const locked: string[] = [];
  byId.forEach((item, id) => {
    const { layerGroup, layerLocked } = layoutOf(item);
    if (layerGroup && !groups.has(layerGroup)) groups.set(layerGroup, groups.size + 1);
    if (layerLocked) locked.push(id);
  });

  const selectorFor = (id: string) =>
    `.e2-puck-shell .e2-canvas-stage--editing[data-e2-layer-canvas="${CSS.escape(canvasId)}"] [data-puck-component="${CSS.escape(id)}"]`;
  // Es solo la representación de edición. El espacio de las capas ocultas se conserva.
  const rulesFor = (ids: Iterable<string>, suffix: string, declaration: string) =>
    [...ids].map(id => `${selectorFor(id)}${suffix}{${declaration}}`).join('\n');
  const canvasStyles = [
    rulesFor(hidden, '', 'visibility:hidden!important;interactivity:inert'),
    rulesFor(hidden, ' *', 'visibility:hidden!important'),
    rulesFor(locked, '', 'pointer-events:none!important;interactivity:inert'),
    rulesFor(locked, ' *', 'pointer-events:none!important'),
    rulesFor(checkedIds.filter(id => !hidden.has(id)), '', 'outline:2px dashed var(--e2-accent);outline-offset:-2px'),
  ].join('\n');

  function choose(item: ComponentData) {
    const id = item.props.id;
    if (isLayerBlocked(id, getItemById, getParentById, hidden)) return;
    let childId = id;
    for (let parent = getParentById(childId); parent; parent = getParentById(childId)) {
      const panels = children.get(parent.props.id) ?? [];
      const panel = panels.find(slot => slot.items.some(child => child.props.id === childId));
      const index = panel ? panelIndex(panel.prop) : undefined;
      if (index !== undefined && parent.type === 'tabs') {
        setActiveTabIndex(parent.props.id, index);
        window.dispatchEvent(new CustomEvent('e2:tabs-select', { detail: { id: parent.props.id, index } }));
      }
      if (index !== undefined && parent.type === 'accordion') {
        setActiveAccordionIndex(parent.props.id, index);
        window.dispatchEvent(new CustomEvent('e2:accordion-select', { detail: { id: parent.props.id, index } }));
      }
      childId = parent.props.id;
    }
    const selector = getSelectorForId(id);
    if (selector) dispatch({ type: 'setUi', ui: { itemSelector: selector } });
    requestAnimationFrame(() => document.querySelector(selectorFor(id))?.scrollIntoView?.({ block: 'nearest' }));
  }

  function toggleChecked(items: Content, item: ComponentData) {
    const ids = groupMembers(items, item).map(member => member.props.id);
    const next = new Set(checkedIds);
    const remove = ids.every(id => next.has(id));
    ids.forEach(id => { if (remove) next.delete(id); else next.add(id); });
    onCheck(next);
  }

  function withLayouts(updates: Map<string, ReturnType<typeof layoutOf>>) {
    dispatch({ type: 'setData', data: previous => patchLayerLayouts(previous, updates) });
  }

  function groupSelection() {
    if (!commonSlot || checkedIds.length < 2 || !canMove) return;
    const group = crypto.randomUUID();
    withLayouts(new Map(commonSlot.filter(item => checked.has(item.props.id))
      .map(item => [item.props.id, { ...layoutOf(item), layerGroup: group }])));
  }

  function ungroupSelection() {
    const affected = new Set<string>();
    for (const id of checkedIds) {
      const item = getItemById(id);
      const slot = siblings.get(id);
      if (!item || !slot || !layoutOf(item).layerGroup) continue;
      groupMembers(slot, item).forEach(member => affected.add(member.props.id));
    }
    withLayouts(new Map([...affected].flatMap(id => {
      const item = getItemById(id);
      if (!item) return [];
      const { layerGroup: _group, ...layout } = layoutOf(item);
      return [[id, layout]];
    })));
  }

  const canUngroup = checkedIds.some(id => Boolean(getItemById(id)?.props.layout?.layerGroup));
  const currentGroup = first ? getItemById(first)?.props.layout?.layerGroup : undefined;
  const canGroup = canMove && checkedIds.length >= 2 &&
    (!currentGroup || !checkedIds.every(id => getItemById(id)?.props.layout?.layerGroup === currentGroup));
  const parent = first ? getParentById(first) : undefined;
  const inFlow = (parent?.type === 'box' || parent?.type === 'canvas') &&
    responsiveValues(parent.props.style, 'desktop').direction !== 'grid';
  const canMoveInFlow = canMove && (inFlow || commonSlot?.every(item =>
    !checked.has(item.props.id) || [layoutOf(item).base, layoutOf(item).md, layoutOf(item).lg].every(intent => intent?.row === undefined)));
  const flowRanks = (action: 'forward' | 'backward') => commonSlot &&
    moveLayers(commonSlot.map(item => item.props.id), checked, action);

  function moveInFlow(action: 'forward' | 'backward') {
    if (!canMoveInFlow) return;
    dispatch({ type: 'setUi', ui: { itemSelector: null } });
    dispatch({
      type: 'setData',
      data: previous => walkTree(previous, editor2PuckConfig, items => {
        if (!items.some(item => item.props.id === first)) return;
        const ranks = moveLayers(items.map(item => item.props.id), checked, action);
        if (ranks) return [...items].sort((a, b) => ranks.get(a.props.id)! - ranks.get(b.props.id)!);
      }),
    });
  }

  function clearSelectionIfBlocked(nextHidden: ReadonlySet<string>, locking?: string) {
    const blocking = locking ? new Set([...nextHidden, locking]) : nextHidden;
    if (selectedItem && isLayerBlocked(selectedItem.props.id, getItemById, getParentById, blocking)) {
      dispatch({ type: 'setUi', ui: { itemSelector: null } });
    }
  }

  function submitName(event: FormEvent, item: ComponentData) {
    event.preventDefault();
    const { layerName: _name, ...layout } = layoutOf(item);
    const clean = name.trim();
    withLayouts(new Map([[item.props.id, clean ? { ...layout, layerName: clean } : layout]]));
    setRenaming(null);
  }

  function renderSlot(items: Content) {
    const byId = new Map(items.map(item => [item.props.id, item]));
    return (
      <ul className="e2-layer-list">
        {orderedLayers(items).reverse().map(id => {
          const item = byId.get(id)!;
          const label = layerName(item);
          const layout = layoutOf(item);
          const isHidden = hidden.has(id);
          const isBlocked = isLayerBlocked(id, getItemById, getParentById, hidden);
          const slots = children.get(id) ?? [];
          return (
            <li key={id}>
              <div className="e2-layer-row" data-active={selectedItem?.props.id === id || checked.has(id) || undefined}>
                <input type="checkbox" aria-label={`Seleccionar capa ${label}`} checked={checked.has(id)}
                  onChange={() => toggleChecked(items, item)} />
                {renaming === id ? (
                  <form className="e2-layer-name-form" onSubmit={event => submitName(event, item)}>
                    <input aria-label="Nombre de la capa" value={name} maxLength={80} autoFocus
                      onChange={event => setName(event.target.value)} onKeyDown={event => {
                        if (event.key === 'Escape') setRenaming(null);
                      }} />
                    <button type="submit" className="e2-button e2-button--quiet">Guardar</button>
                    <button type="button" className="e2-icon-button" aria-label="Cancelar cambio de nombre" title="Cancelar"
                      onClick={() => setRenaming(null)}><X size={14} aria-hidden="true" /></button>
                  </form>
                ) : (
                  <button type="button" className="e2-layer-name" title={label} onClick={() => choose(item)} disabled={isBlocked}>
                    {label}
                  </button>
                )}
                {renaming !== id && layout.layerGroup && <span className="e2-layer-tag">Grupo {groups.get(layout.layerGroup)}</span>}
                {renaming !== id && <div className="e2-layer-row__actions">
                  <button type="button" className="e2-icon-button" aria-label={`Renombrar capa ${label}`} title="Renombrar capa"
                    onClick={() => { setName(layout.layerName ?? label); setRenaming(id); }}>
                    <Pencil size={14} aria-hidden="true" />
                  </button>
                  <button type="button" className="e2-icon-button" aria-label={`${isHidden ? 'Mostrar' : 'Ocultar'} capa ${label}`}
                    title={isHidden ? 'Mostrar en el lienzo' : 'Ocultar en el lienzo'} onClick={() => {
                      const next = new Set(hidden);
                      if (isHidden) next.delete(id); else next.add(id);
                      clearSelectionIfBlocked(next);
                      onHide(next);
                    }}>
                    {isHidden ? <EyeOff size={15} aria-hidden="true" /> : <Eye size={15} aria-hidden="true" />}
                  </button>
                  <button type="button" className="e2-icon-button" aria-label={`${layout.layerLocked ? 'Desbloquear' : 'Bloquear'} capa ${label}`}
                    title={layout.layerLocked ? 'Desbloquear capa' : 'Bloquear capa'} onClick={() => {
                      const { layerLocked, ...rest } = layout;
                      if (!layerLocked) clearSelectionIfBlocked(hidden, id);
                      withLayouts(new Map([[id, layerLocked ? rest : { ...rest, layerLocked: true }]]));
                    }}>
                    {layout.layerLocked ? <Lock size={14} aria-hidden="true" /> : <LockOpen size={14} aria-hidden="true" />}
                  </button>
                </div>}
              </div>
              {slots.length > 0 && (
                <details className="e2-layer-children">
                  <summary>Capas dentro de {label}</summary>
                  {slots.map(slot => {
                    const index = panelIndex(slot.prop);
                    const title = index === undefined ? null : item.props.items?.[index]?.title;
                    return <div key={slot.prop}>{title && <p className="e2-layer-slot-label">{title}</p>}{renderSlot(slot.items)}</div>;
                  })}
                </details>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <>
      <style>{canvasStyles}</style>
      <details className="e2-outline e2-page-layers" open={open} onToggle={event => onToggle(event.currentTarget.open)}>
        <summary><Layers size={15} aria-hidden="true" /> Árbol de la página</summary>
        {open && (
          <>
            <div className="e2-layer-toolbar">
              <span role="status">{checkedIds.length ? `${checkedIds.length} en la selección` : 'Marca capas para moverlas juntas.'}</span>
              {checkedIds.length > 0 && (
                <>
                  <button type="button" className="e2-button e2-button--quiet" onClick={groupSelection} disabled={!canGroup}>
                    <Group size={15} aria-hidden="true" /> Agrupar
                  </button>
                  <button type="button" className="e2-button e2-button--quiet" onClick={ungroupSelection} disabled={!canUngroup}>
                    <Ungroup size={15} aria-hidden="true" /> Desagrupar
                  </button>
                  {canMove && first && <BlockLayerActions id={first} checked={checked} />}
                  {canMoveInFlow && (
                    <div className="e2-layer-row__actions" role="group" aria-label="Posición en la página">
                      <button type="button" className="e2-icon-button" aria-label="Subir en la página" title="Subir en la página"
                        disabled={!flowRanks('backward')} onClick={() => moveInFlow('backward')}><ArrowUp size={15} aria-hidden="true" /></button>
                      <button type="button" className="e2-icon-button" aria-label="Bajar en la página" title="Bajar en la página"
                        disabled={!flowRanks('forward')} onClick={() => moveInFlow('forward')}><ArrowDown size={15} aria-hidden="true" /></button>
                    </div>
                  )}
                  <button type="button" className="e2-icon-button" aria-label="Limpiar selección de capas" title="Limpiar selección"
                    onClick={() => onCheck(EMPTY_LAYER_IDS)}><X size={15} aria-hidden="true" /></button>
                  {checkedIds.length > 1 && !commonSlot && <span>Elige capas del mismo contenedor.</span>}
                  {commonSlot && !canMove && <span>Desbloquea las capas seleccionadas para moverlas.</span>}
                  {checkedIds.length > 1 && canMove && !canMoveInFlow && <span>Arrastra una de las capas en el lienzo.</span>}
                </>
              )}
              {hidden.size > 0 && <button type="button" className="e2-button e2-button--quiet" onClick={() => onHide(EMPTY_LAYER_IDS)}>Mostrar todas</button>}
            </div>
            <div className="e2-layer-scroll">
              {children.get('root')?.map(slot => <div key={slot.prop}>{renderSlot(slot.items)}</div>) ??
                <p className="e2-layer-empty">Las capas aparecerán al añadir bloques.</p>}
            </div>
          </>
        )}
      </details>
    </>
  );
}
