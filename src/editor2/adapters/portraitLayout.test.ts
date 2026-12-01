import { describe, expect, it } from 'vitest';
import { createEmptyCanvasDoc, createPlacedBlock, createTextBlock } from '../domain/defaults';
import { pageLayoutScreen } from '../domain/responsive';
import type { PlacedBlock } from '../domain/schema';
import { toPuckData } from './puck';
import { portraitLayout } from './portraitLayout';

const text = (value: string, start: number, row: number): PlacedBlock => ({
  ...createPlacedBlock(createTextBlock({ text: value })),
  layout: { base: { span: 10, start, row, rowSpan: 3 } },
});

describe('adaptación automática del Editor 2.0', () => {
  it.each([
    [390, 844, 'mobile'],
    [844, 390, 'mobile'],
    [768, 1024, 'tablet'],
    [1024, 1366, 'tablet'],
    [1024, 768, 'desktop'],
    [1366, 1024, 'desktop'],
    [1440, 900, 'desktop'],
  ] as const)('elige la composición a %i × %i', (width, height, expected) => {
    expect(pageLayoutScreen(width, height)).toBe(expected);
  });

  it('ordena por posición, mantiene el fondo detrás del contenido y deja crecer el texto', () => {
    const left = text('Izquierda', 2, 10);
    const right = text('Derecha', 13, 10);
    const shape: PlacedBlock = {
      block: { id: 'b2755c95-ddf2-47a0-8afc-32bcbaa24dd8', type: 'shape', props: { shape: 'rectangle' } },
      layout: { base: { span: 24, start: 1, row: 9, rowSpan: 6 } },
    };
    const source = toPuckData(createEmptyCanvasDoc('home', { children: [right, shape, left] }));
    const adapted = portraitLayout(source, 'mobile', 390).content;
    expect(adapted.map(({ props }) => props.id)).toEqual([
      `shape-${shape.block.id}`, `text-${left.block.id}`, `text-${right.block.id}`,
    ]);
    expect(adapted[0].props.layout.base).toMatchObject({ row: 1, rowSpan: 1, span: 24 });
    expect(adapted.slice(1).map(({ props }) => props.layout.base)).toEqual([
      { span: 24, start: 1, row: 1 },
      { span: 24, start: 1, row: 1.5 },
    ]);
    expect(source.content[0].props.layout.base.row).toBe(10);
  });

  it('mantiene dos columnas en tableta cuando el contenedor tiene ancho suficiente', () => {
    const left = text('Izquierda', 2, 10);
    const right = text('Derecha', 13, 10);
    const source = toPuckData(createEmptyCanvasDoc('home', { children: [right, left] }));
    const tablet = portraitLayout(source, 'tablet', 768).content;
    const narrowTablet = portraitLayout(source, 'tablet', 600).content;
    expect(tablet.map(({ props }) => props.layout.base)).toEqual([
      { span: 11.5, start: 1, row: 1 },
      { span: 11.5, start: 13.5, row: 1 },
    ]);
    expect(narrowTablet.map(({ props }) => props.layout.base.row)).toEqual([1, 1.5]);
  });

  it('deja accesibles las imágenes del carrusel y limita los márgenes solo en la adaptación', () => {
    const carousel: PlacedBlock = {
      block: {
        id: 'b2755c95-ddf2-47a0-8afc-32bcbaa24dd8',
        type: 'carousel',
        props: {
          items: [{ src: 'https://example.test/a.png', alt: 'Placa' }],
          fit: 'cover', showArrows: false, showDots: false,
          style: { maxWidth: '560', padding: { mode: 'axis', x: 80, y: 50 } },
        },
      },
      layout: { base: { span: 24, start: 1, row: 1, rowSpan: 4 } },
    };
    const source = toPuckData(createEmptyCanvasDoc('home', { children: [carousel] }));
    const [item] = portraitLayout(source, 'mobile', 320).content;
    expect(item.props).toMatchObject({ fit: 'contain', showArrows: true, style: { padding: { x: 24, y: 24 } } });
    expect(item.props.style?.maxWidth).toBeUndefined();
    expect(portraitLayout(source, 'tablet', 768).content[0].props.style?.maxWidth).toBe('560');
    expect(source.content[0].props).toMatchObject({ fit: 'cover', showArrows: false, style: { padding: { x: 80, y: 50 } } });
  });
});
