import { ChevronDown, ChevronsDown, ChevronUp, ChevronsUp } from 'lucide-react';
import { usePuck, walkTree, type Content } from '@puckeditor/core';
import { useMemo } from 'react';
import { layerOrder, moveLayer, type LayerAction } from '../domain/blockLayers';
import { editor2PuckConfig } from './Editor2Blocks';

const actions = [
  { id: 'back', label: 'Enviar al fondo', Icon: ChevronsDown },
  { id: 'backward', label: 'Enviar hacia atrás', Icon: ChevronDown },
  { id: 'forward', label: 'Traer hacia delante', Icon: ChevronUp },
  { id: 'front', label: 'Traer al frente', Icon: ChevronsUp },
] as const;

function orderOf(items: Content) {
  return layerOrder(items.map(item => ({ id: item.props.id, type: item.type, layer: item.props.layout?.layer })));
}

export default function BlockLayerActions({ id }: { id: string }) {
  const { appState, dispatch } = usePuck();
  const order = useMemo(() => {
    let found: string[] = [];
    walkTree(appState.data, editor2PuckConfig, items => {
      if (items.some(item => item.props.id === id)) found = orderOf(items);
    });
    return found;
  }, [appState.data, id]);
  const position = order.indexOf(id);
  if (position < 0) return null;

  function changeLayer(action: LayerAction) {
    dispatch({
      type: 'setData',
      data: previous => walkTree(previous, editor2PuckConfig, items => {
        if (!items.some(item => item.props.id === id)) return;
        const ranks = moveLayer(orderOf(items), id, action);
        if (ranks) return items.map(item => ({
          ...item,
          props: { ...item.props, layout: { ...item.props.layout, layer: ranks.get(item.props.id) } },
        }));
      }),
    });
  }

  return (
    <div className="e2-puck-actionbar__group e2-puck-actionbar__layers" role="group" aria-label="Orden de capas">
      {actions.map(({ id: action, label, Icon }) => {
        const unavailable = action === 'forward' || action === 'front' ? position === order.length - 1 : position === 0;
        return (
          <button key={action} type="button" aria-label={label} title={label} aria-disabled={unavailable}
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
