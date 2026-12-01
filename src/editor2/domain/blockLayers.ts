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
  return moveLayers(order, new Set([id]), action);
}

export function moveLayers(order: string[], ids: ReadonlySet<string>, action: LayerAction): Map<string, number> | undefined {
  const moving = order.filter(id => ids.has(id));
  const stationary = order.filter(id => !ids.has(id));
  let next: string[];
  if (action === 'front' || action === 'back') {
    next = action === 'front' ? [...stationary, ...moving] : [...moving, ...stationary];
  } else {
    const step = action === 'forward' ? 1 : -1;
    next = order.slice();
    for (let i = step === 1 ? next.length - 2 : 1; i >= 0 && i < next.length; i -= step) {
      if (ids.has(next[i]) && !ids.has(next[i + step])) {
        [next[i], next[i + step]] = [next[i + step], next[i]];
      }
    }
  }
  if (next.every((id, index) => id === order[index])) return;
  return new Map(next.map((blockId, index) => [blockId, index + 1]));
}
