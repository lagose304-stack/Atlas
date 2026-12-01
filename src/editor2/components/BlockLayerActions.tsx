import { ChevronDown, ChevronsDown, ChevronUp, ChevronsUp } from 'lucide-react';
import { usePuck, type Content } from '@puckeditor/core';
import { useMemo } from 'react';
import { moveLayers, type LayerAction } from '../domain/blockLayers';
import { groupMembers, layerSlots, layoutOf, orderedLayers, patchLayerLayouts } from './puckLayers';

const actions = [
  { id: 'back', label: 'Enviar al fondo', Icon: ChevronsDown },
  { id: 'backward', label: 'Enviar hacia atrás', Icon: ChevronDown },
  { id: 'forward', label: 'Traer hacia delante', Icon: ChevronUp },
  { id: 'front', label: 'Traer al frente', Icon: ChevronsUp },
] as const;

function targetsFor(items: Content, id: string, checked?: ReadonlySet<string>) {
  const anchor = items.find(item => item.props.id === id);
  if (!anchor) return [];
  const targets = checked ? items.filter(item => checked.has(item.props.id)) : groupMembers(items, anchor);
  return targets.some(item => layoutOf(item).layerLocked) ? [] : targets;
}

export default function BlockLayerActions({ id, checked }: { id: string; checked?: ReadonlySet<string> }) {
  const { appState, dispatch } = usePuck();
  const items = useMemo(() => layerSlots(appState.data).siblings.get(id), [appState.data, id]);
  if (!items) return null;
  const targetIds = new Set(targetsFor(items, id, checked).map(item => item.props.id));
  const order = orderedLayers(items);

  function changeLayer(action: LayerAction) {
    dispatch({
      type: 'setData',
      data: previous => {
        const siblings = layerSlots(previous).siblings.get(id);
        if (!siblings) return previous;
        const moving = new Set(targetsFor(siblings, id, checked).map(item => item.props.id));
        const ranks = moveLayers(orderedLayers(siblings), moving, action);
        if (!ranks) return previous;
        // Renumerar el contexto completo conserva el orden relativo de las demás capas.
        return patchLayerLayouts(previous, new Map(siblings.map(item => [
          item.props.id, { ...layoutOf(item), layer: ranks.get(item.props.id) },
        ])));
      },
    });
  }

  return (
    <div className={checked ? 'e2-layer-row__actions' : 'e2-puck-actionbar__group e2-puck-actionbar__layers'}
      role="group" aria-label="Orden de capas">
      {actions.map(({ id: action, label, Icon }) => {
        const unavailable = !moveLayers(order, targetIds, action);
        return (
          <button key={action} type="button" className={checked ? 'e2-icon-button' : undefined}
            aria-label={label} title={label} aria-disabled={unavailable} disabled={checked ? unavailable : undefined}
            onPointerDown={event => event.stopPropagation()}
            onClick={event => {
              event.stopPropagation();
              if (!unavailable) changeLayer(action);
            }}>
            <Icon size={15} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
