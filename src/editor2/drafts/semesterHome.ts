import {
  createBoxBlock,
  createButtonBlock,
  createEmptyCanvasDoc,
  createHeadingBlock,
  createImageBlock,
  createLayoutIntent,
  createLeafPlacedBlock,
  createNestedCanvasNode,
  createTextBlock,
  EDITOR2_DEFAULT_IMAGE_SRC,
} from '../domain/defaults';
import { canvasDocSchema, type BlockStyle, type LeafPlacedBlock, type NestedCanvasNode } from '../domain/schema';

const navy = '#113453';
const paper = '#ffffff';
const ink = '#27445b';
const teal = '#075b66';
const mist = '#e9f5f5';
const plates = new URL('/placas/', EDITOR2_DEFAULT_IMAGE_SRC);

type SectionChild = NestedCanvasNode['slots']['children'][number];

function title(text: string, level: 1 | 2 | 3, size: number, color = ink) {
  const block = createHeadingBlock({ level, text });
  block.props.appearance = { font: level === 3 ? 'Montserrat' : 'Fraunces', color, lineHeight: 1.1, letterSpacing: -0.7 };
  block.props.style = {
    textSize: size,
    responsive: {
      tablet: { textSize: Math.min(size, 48) },
      mobile: { textSize: Math.min(size, level === 1 ? 39 : 28) },
    },
  };
  return createLeafPlacedBlock(block);
}

function copy(text: string, color = ink, size = 16, bold = false) {
  const block = createTextBlock({ text });
  block.props.appearance = { color, lineHeight: 1.55, bold };
  block.props.style = { textSize: size };
  return createLeafPlacedBlock(block);
}

function link(label: string, href: string, variant: 'solid' | 'soft' = 'soft') {
  const item = createLeafPlacedBlock(createButtonBlock({ label, href, color: teal, variant }));
  item.layout.base.flexSize = 'fixed';
  item.layout.base.widthPx = 220;
  return item;
}

function plate(path: string, alt: string) {
  const block = createImageBlock({ src: new URL(path, plates).href, alt, fit: 'cover', zoom: true });
  block.props.media = { aspect: '16/9', radius: 14, showCaption: false, stageBackground: mist };
  return createLeafPlacedBlock(block);
}

function column(children: LeafPlacedBlock[], style: BlockStyle = {}, start = 1, span = 24): SectionChild {
  return {
    block: createBoxBlock({ gap: 'sm', style: { flow: { direction: 'column' }, ...style }, children }),
    layout: { base: { start, span } },
  };
}

function section(color: string, padding: number, children: SectionChild[]) {
  const block: NestedCanvasNode = createNestedCanvasNode({ gap: 'md' });
  block.props.style = {
    background: { type: 'solid', color },
    border: { width: 1, style: 'solid', color: '#c7dfe6' },
    radius: { mode: 'uniform', value: 19 },
    padding: { mode: 'uniform', value: padding },
    responsive: { mobile: { gap: 'md' } },
  };
  block.slots.children = children;
  return { block, layout: createLayoutIntent() };
}

function resource(titleText: string, description: string, label: string, href: string, start: number) {
  return column([title(titleText, 3, 19, navy), copy(description, ink, 15), link(label, href)], {
    border: { style: 'solid', color: '#84b9c2', width: 2, sides: 'top' },
    padding: { mode: 'custom', t: 15 },
  }, start, 7.5);
}

export function createSemesterHomeDraft() {
  const hero = section(mist, 32, [
    column([
      copy('Cierre de semestre', teal, 15, true),
      title('Hasta el próximo laboratorio', 1, 58, navy),
      copy('Gracias por compartir las prácticas de histología. Aquí queda el Atlas para repasar las placas que vimos en el laboratorio.'),
      link('Consultar el temario', '/temario', 'solid'),
    ], {}, 1, 10.5),
    column([
      plate('Epitelios/Cilindrico_Simple/vaoc52z9t6vsry0sxln2.webp', 'Micrografía de epitelio cilíndrico simple'),
      copy('Epitelio cilíndrico simple · Colección del Atlas', ink, 14, true),
    ], {}, 13, 12),
  ]);

  const resources = section(paper, 28, [
    column([
      title('Para el repaso', 2, 35, navy),
    ], { padding: { mode: 'custom', b: 17 } }),
    resource('Temario', 'Consulta los tejidos y órganos estudiados en cada parcial.', 'Ver temas', '/temario', 1),
    resource('Evaluaciones', 'Practica con los ejercicios disponibles en el Atlas.', 'Ver evaluaciones', '/evaluaciones', 9.5),
    resource('Comparador de placas', 'Observa dos micrografías lado a lado.', 'Abrir comparador', '/herramientas/comparador', 17.5),
  ]);

  const observation = section('#eef4fa', 28, [
    column([
      plate('Tejido_Adiposo/Tejido_Adiposo_Blanco/rc2jmtrr6jefzlx1cu6f.webp', 'Micrografía de tejido adiposo blanco del Atlas'),
    ], {}, 1, 10),
    column([
      title('Una placa para cerrar', 2, 35, navy),
      copy('En el tejido adiposo blanco, una gran gota de lípido ocupa casi toda la célula. Busca los núcleos desplazados hacia el borde en esta micrografía.'),
      link('Ver el equipo del Atlas', '/creditos'),
    ], {}, 12.5, 12.5),
  ]);

  return canvasDocSchema.parse({
    ...createEmptyCanvasDoc('home', { gap: 'lg', children: [hero, resources, observation] }),
    replacesHomeContent: true,
  });
}
