import { walkTree, type ComponentData, type Content, type Data } from '@puckeditor/core';
import { layerOrder } from '../domain/blockLayers';
import type { LayoutIntent } from '../domain/schema';
import { editor2PuckConfig } from './Editor2Blocks';

export function layoutOf(item: ComponentData): LayoutIntent {
  return item.props.layout;
}

export function layerSlots(data: Data) {
  const children = new Map<string, { items: Content; prop: string }[]>();
  const siblings = new Map<string, Content>();
  const byId = new Map<string, ComponentData>();
  walkTree(data, editor2PuckConfig, (items, { parentId, propName }) => {
    if (!items.length) return;
    const slots = children.get(parentId) ?? [];
    slots.push({ items, prop: propName });
    children.set(parentId, slots);
    items.forEach(item => {
      siblings.set(item.props.id, items);
      byId.set(item.props.id, item);
    });
  });
  return { children, siblings, byId };
}

export function orderedLayers(items: Content): string[] {
  return layerOrder(items.map(item => ({ id: item.props.id, type: item.type, layer: layoutOf(item).layer })));
}

export function groupMembers(items: Content, item: ComponentData): Content {
  const group = layoutOf(item).layerGroup;
  return group ? items.filter(candidate => layoutOf(candidate).layerGroup === group) : [item];
}

export function isLayerBlocked(
  id: string,
  getItem: (id: string) => ComponentData | undefined,
  getParent: (id: string) => ComponentData | undefined,
  hidden: ReadonlySet<string>,
): boolean {
  for (let item = getItem(id); item; item = getParent(item.props.id)) {
    if (layoutOf(item)?.layerLocked || hidden.has(item.props.id)) return true;
  }
  return false;
}

export function patchLayerLayouts(data: Data, updates: ReadonlyMap<string, LayoutIntent>): Data {
  return walkTree(data, editor2PuckConfig, items => {
    if (!items.some(item => updates.has(item.props.id))) return;
    return items.map(item => {
      const layout = updates.get(item.props.id);
      return layout ? { ...item, props: { ...item.props, layout } } : item;
    });
  });
}
