import { describe, expect, it } from 'vitest';
import { layerOrder, moveLayer, moveLayers } from './blockLayers';

describe('capas de un grupo', () => {
  it('sitúa las formas automáticas al fondo y el contenido nuevo delante de capas explícitas', () => {
    expect(layerOrder([
      { id: 'heading', type: 'heading' },
      { id: 'button', type: 'button', layer: 1 },
      { id: 'background', type: 'shape' },
      { id: 'overlay', type: 'shape', layer: 2 },
      { id: 'image', type: 'image' },
    ])).toEqual(['background', 'button', 'overlay', 'heading', 'image']);
  });

  it.each([
    ['forward', ['a', 'b', 'd', 'c', 'e']],
    ['backward', ['a', 'c', 'b', 'd', 'e']],
    ['front', ['a', 'b', 'd', 'e', 'c']],
    ['back', ['c', 'a', 'b', 'd', 'e']],
  ] as const)('aplica %s sin alterar la lista original', (action, expected) => {
    const order = ['a', 'b', 'c', 'd', 'e'];
    const ranks = moveLayer(order, 'c', action);
    expect([...ranks!.keys()]).toEqual(expected);
    expect(order).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('mueve una selección sin invertir el orden relativo de las capas', () => {
    const order = ['a', 'b', 'c', 'd', 'e'];
    const group = new Set(['b', 'd']);
    expect([...moveLayers(order, group, 'forward')!.keys()]).toEqual(['a', 'c', 'b', 'e', 'd']);
    expect([...moveLayers(order, group, 'front')!.keys()]).toEqual(['a', 'c', 'e', 'b', 'd']);
    expect(moveLayers(order, new Set(['d', 'e']), 'forward')).toBeUndefined();
  });
});
