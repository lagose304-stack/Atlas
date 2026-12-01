export type LayerAction = 'forward' | 'backward' | 'front' | 'back';

type LayerItem = { id: string; type: string; layer?: number };

export function layerOrder(items: LayerItem[]): string[] {
  const priority = (item: LayerItem) => item.layer ?? (item.type === 'shape' ? 0 : Infinity);
  return [...items].sort((a, b) => {
    const first = priority(a);
    const second = priority(b);
    return first < second ? -1 : first > second ? 1 : 0;
  }).map(item => item.id);
}

export function moveLayer(order: string[], id: string, action: LayerAction): Map<string, number> | undefined {
  const from = order.indexOf(id);
  if (from < 0) return;
  const last = order.length - 1;
  const target = {
    forward: Math.min(last, from + 1),
    backward: Math.max(0, from - 1),
    front: last,
    back: 0,
  }[action];
  if (from === target) return;
  const next = order.slice();
  next.splice(from, 1);
  next.splice(target, 0, id);
  return new Map(next.map((blockId, index) => [blockId, index + 1]));
}
