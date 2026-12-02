import { getCloudinaryImageUrl } from '../../services/cloudinaryImages';
import {
  createBadgeBlock,
  createBoxBlock,
  createButtonBlock,
  createDividerBlock,
  createHeadingBlock,
  createIconBlock,
  createImageBlock,
  createLayoutIntent,
  createLeafPlacedBlock,
  createNestedCanvasNode,
  createTableBlock,
  createTextBlock,
  EDITOR2_DEFAULT_IMAGE_SRC,
} from './defaults';
import type { BlockStyle, BoxChildPlacedBlock, LeafPlacedBlock, NestedCanvasNode, PlacedBlock, TextAppearance } from './schema';

type Media = 'thumbnail';
type SectionChild = NestedCanvasNode['slots']['children'][number];

export type AtlasSectionTemplate = {
  id: string;
  name: string;
  category: 'Portadas' | 'Fundamentos' | 'Laboratorio';
  description: string;
  build: (media?: Media) => PlacedBlock;
};

const white = '#ffffff';

const slide = { ink: '#3b2a78', accent: '#5a3f8f', tint: '#f7edf7', line: '#dbc9e6' };
const sky = { ink: '#0b365d', accent: '#0369a1', tint: '#eef8ff', line: '#badbed' };
const indigo = { ink: '#272158', accent: '#4338ca', tint: '#f6f5ff', line: '#d0cff5' };
const green = { ink: '#16472f', accent: '#047857', tint: '#edf9f3', line: '#b7dfca' };
const rose = { ink: '#621d4b', accent: '#982b6c', tint: '#fcf0f7', line: '#ecc6df' };
const amber = { ink: '#623907', accent: '#92510f', tint: '#fff7e6', line: '#edd3a1' };

type Palette = typeof sky;

const platesBase = new URL('/placas/', EDITOR2_DEFAULT_IMAGE_SRC);
const plates = {
  cuboidal: new URL('Epitelios/Epitelio_Cubico_Simple/1787966670933_cess.webp', platesBase).href,
  columnar: new URL('Epitelios/Cilindrico_Simple/vaoc52z9t6vsry0sxln2.webp', platesBase).href,
  stratified: new URL('Epitelios/Epitelio_Plano_Estratificado_No_Queratinizado/eilbats6yveukwziagkv.webp', platesBase).href,
};

function heading(text: string, color: string, size = 30, options: Pick<TextAppearance, 'font' | 'align'> = {}) {
  const block = createHeadingBlock({ level: size >= 25 ? 2 : 3, text });
  block.props.appearance = { bold: true, color, lineHeight: 1.16, letterSpacing: -0.8, ...options };
  block.props.style = {
    textSize: size,
    responsive: { mobile: { textSize: Math.min(size, 28) }, tablet: { textSize: Math.min(size, 34) } },
  };
  return createLeafPlacedBlock(block);
}

function paragraph(text: string, options: TextAppearance = {}) {
  const block = createTextBlock({ text });
  block.props.appearance = { color: '#334155', lineHeight: 1.58, ...options };
  block.props.style = { textSize: 15 };
  return createLeafPlacedBlock(block);
}

function badge(text: string, palette: Palette, icon?: string, variant: 'soft' | 'solid' | 'swatch' = 'soft') {
  return createLeafPlacedBlock(createBadgeBlock({ text, color: palette.accent, variant, icon }));
}

function action(label: string, href: string, palette: Palette, icon: string, variant: 'solid' | 'soft' | 'outline') {
  const block = createButtonBlock({ label, href, variant, color: palette.accent });
  block.props.icon = icon;
  return createLeafPlacedBlock(block);
}

function plate(src: string, label: string, palette: Palette, media?: Media, aspect: '4/3' | '16/9' = '4/3') {
  const block = createImageBlock({
    src: media ? getCloudinaryImageUrl(src, 'thumb') : src,
    alt: label,
    fit: 'cover',
    zoom: true,
  });
  block.props.media = { aspect, radius: 8, stageBackground: palette.tint, showCaption: false };
  block.props.style = {
    background: { type: 'solid', color: white },
    border: { width: 1, style: 'solid', color: palette.line },
    padding: { mode: 'uniform', value: 5 },
    radius: { mode: 'uniform', value: 12 },
  };
  return createLeafPlacedBlock(block);
}

function group(children: BoxChildPlacedBlock[], style: BlockStyle = {}): SectionChild {
  return {
    block: createBoxBlock({ gap: 'sm', style: { flow: { direction: 'column' }, ...style }, children }),
    layout: createLayoutIntent(),
  };
}

function panel(palette: Palette, children: BoxChildPlacedBlock[], background = white, padding = 16, flow?: BlockStyle['flow']) {
  return group(children, {
    background: { type: 'solid', color: background },
    border: { width: 1, style: 'solid', color: palette.line },
    radius: { mode: 'uniform', value: 14 },
    padding: { mode: 'uniform', value: padding },
    ...(flow && { flow }),
  });
}

// Deja una columna de la cuadrícula como separación entre paneles.
function row(...columns: SectionChild[]): SectionChild[] {
  const gap = 0.5;
  const span = (24 - gap * (columns.length - 1)) / columns.length;
  return columns.map((column, index) => {
    const start = 1 + Math.round(index * (span + gap) * 2) / 2;
    const end = 1 + Math.round(((index + 1) * span + index * gap) * 2) / 2;
    return { ...column, layout: { base: { span: end - start, start } } };
  });
}

function section(palette: Palette, children: SectionChild[], background = palette.tint, style?: BlockStyle): PlacedBlock {
  const block: NestedCanvasNode = createNestedCanvasNode({ gap: 'md' });
  block.props.style = {
    background: { type: 'solid', color: background },
    border: { width: 1, style: 'solid', color: palette.line },
    radius: { mode: 'uniform', value: 22 },
    padding: { mode: 'uniform', value: 24 },
    responsive: { mobile: { gap: 'sm' } },
    ...style,
  };
  block.slots.children = children;
  return { block, layout: createLayoutIntent() };
}

function header(title: string, description: string, palette: Palette) {
  return group([
    heading(title, palette.ink),
    paragraph(description),
  ], { padding: { mode: 'custom', b: 10 } });
}

function accentRule(color: string, padding = 0) {
  const block = createDividerBlock({ orientation: 'horizontal', color, thickness: 2 });
  if (padding) block.props.style = { padding: { mode: 'axis', x: 0, y: padding } };
  return createLeafPlacedBlock(block);
}

function feature(palette: Palette, title: string, icon: string, lead: string, items: string) {
  return panel(palette, [
    badge(title, palette, icon, 'solid'),
    heading(lead, palette.ink, 19),
    paragraph(items, { bullets: true, bulletStyle: 'check', bulletColor: palette.accent }),
  ], palette.tint);
}

function tissueRow(palette: Palette, label: string, title: string, description: string) {
  const children: LeafPlacedBlock[] = [badge(label, palette, 'layers'), heading(title, palette.ink, 20)];
  const labelColumn = createBoxBlock({
    gap: 'sm',
    style: { flow: { direction: 'column' } },
  });
  const copy = paragraph(description);
  copy.layout.base.flexSize = 'fill';
  return panel(palette, [
    {
      block: { ...labelColumn, props: { ...labelColumn.props, boxDepth: 1 }, slots: { children } },
      layout: { base: { span: 8, flexSize: 'fixed', widthPx: 250 } },
    },
    copy,
  ], white, 16, { direction: 'row', align: 'center' });
}

export const ATLAS_SECTION_TEMPLATES: readonly AtlasSectionTemplate[] = [
  {
    id: 'publicacion-semanal',
    name: 'Publicación semanal',
    category: 'Portadas',
    description: 'Temario destacado y placa de la semana, con el marco de lámina del original.',
    build: (media) => section(slide, row(
      panel(slide, [
        badge('En el laboratorio', slide, 'calendar'),
        heading('Temas de la semana', slide.ink, 42, { font: 'Fraunces' }),
        accentRule(slide.line),
        action('Explorar el temario', '/temario', slide, 'book-open', 'soft'),
        action('Practicar identificación', '/evaluaciones', slide, 'microscope', 'outline'),
      ], '#fcf7fb', 22),
      panel(slide, [
        badge('Placa de la semana', slide, 'microscope', 'solid'),
        plate(plates.cuboidal, 'Epitelio cúbico simple', slide, media, '16/9'),
        paragraph('Epitelio cúbico simple', { color: slide.ink, bold: true }),
      ], '#eaf4f6', 14),
    )),
  },
  {
    id: 'semana-examenes',
    name: 'Semana de exámenes',
    category: 'Portadas',
    description: 'Banner de parcial con accesos rápidos y un panel de repaso.',
    build: () => section(sky, row(
      panel(sky, [
        badge('Periodo de evaluaciones', sky, 'calendar'),
        heading('Semana de exámenes', sky.ink, 38),
        heading('Primer parcial', sky.accent, 22),
        paragraph('Repasa los conceptos clave y practica la identificación de las estructuras del laboratorio.'),
        action('Repasar temario', '/temario?parcial=primer', sky, 'book-open', 'solid'),
      ], white, 22),
      panel(sky, [
        createLeafPlacedBlock(createIconBlock({ name: 'graduation-cap', size: 44, color: sky.accent, bgColor: white, frame: 'rounded' })),
        heading('Estación de repaso', sky.ink, 24),
        paragraph('Arquitectura del tejido\nRasgos de identificación\nPráctica con láminas', { numbered: true, bulletColor: sky.accent }),
        action('Ver evaluaciones', '/evaluaciones', sky, 'clipboard-list', 'outline'),
      ], '#dceefa', 22),
    ), '#e5f2fc'),
  },
  {
    id: 'generalidades-tejido',
    name: 'Generalidades del tejido',
    category: 'Fundamentos',
    description: 'Introducción, micrografía central e idea clave en tres paneles.',
    build: (media) => section(indigo, [
      ...row(
        group([
          badge('Fundamentos', indigo, 'book-open'),
          heading('Epitelio cilíndrico simple', indigo.ink),
          paragraph('Una capa de células altas reviste superficies donde predominan la absorción y la secreción.'),
        ]),
        group([
          plate(plates.columnar, 'Epitelio cilíndrico simple', indigo, media),
          paragraph('Micrografía de referencia', { color: indigo.ink, bold: true }),
        ]),
        panel(indigo, [
          badge('Idea clave', indigo, 'layers', 'solid'),
          heading('La forma orienta', indigo.ink, 21),
          paragraph('Busca núcleos ovalados hacia la base y confirma que las células llegan hasta la superficie libre.'),
        ], indigo.tint),
      ),
      accentRule(indigo.line, 8),
      panel(indigo, [
        badge('Consejo de laboratorio', indigo, 'microscope'),
        paragraph('Empieza por el borde libre a bajo aumento y confirma la organización a mayor aumento.'),
      ], indigo.tint),
    ], '#fcfbff', { border: { width: 3, style: 'solid', color: indigo.accent, sides: 'top' } }),
  },
  {
    id: 'triada-histologica',
    name: 'Tríada histológica',
    category: 'Fundamentos',
    description: 'Tarjetas de función, criterios morfológicos y ubicaciones anatómicas.',
    build: () => section(sky, [
      header('Función, forma y ubicación', 'Tres formas de reconocer el epitelio de revestimiento.', sky),
      ...row(
        feature(green, 'Función principal', 'activity', 'Intercambio y protección', 'Difusión cuando la barrera es delgada.\nProtección en superficies expuestas.'),
        feature(sky, 'Criterios morfológicos', 'clipboard-list', 'Capas y forma celular', 'Cuenta las capas del revestimiento.\nClasifica las células de la superficie.'),
        feature(amber, 'Ubicaciones anatómicas', 'map-pin', 'Cada órgano tiene pistas', 'Alvéolos: epitelio plano simple.\nEsófago: epitelio plano estratificado.'),
      ),
    ], white),
  },
  {
    id: 'tinciones-histologicas',
    name: 'Tinciones histológicas',
    category: 'Laboratorio',
    description: 'Tarjetas de colorimetría con una micrografía y claves de lectura.',
    build: (media) => section(rose, [
      header('Cómo leer una tinción', 'Identifica primero lo que resalta cada técnica y después interpreta el color.', rose),
      ...row(
        panel(indigo, [
          badge('Hematoxilina y eosina', indigo, 'flask-conical', 'solid'),
          plate(plates.stratified, 'Epitelio plano estratificado no queratinizado con H&E', indigo, media, '16/9'),
          paragraph('Núcleos azul violáceo y citoplasma rosado.'),
        ]),
        panel(rose, [
          badge('PAS', rose, 'flask-conical', 'solid'),
          badge('Magenta', rose, undefined, 'swatch'),
          paragraph('Resalta estructuras ricas en carbohidratos, como membranas basales y glucógeno.'),
        ], rose.tint),
        panel(green, [
          badge('Tricrómico de Masson', green, 'flask-conical', 'solid'),
          badge('Colágeno azul o verde', green, undefined, 'swatch'),
          paragraph('Distingue el colágeno del músculo, que suele teñirse de rojo.'),
        ], green.tint),
      ),
    ], '#fffaff', { border: { width: 3, style: 'solid', color: rose.accent, sides: 'top' } }),
  },
  {
    id: 'texto-tabla-medica',
    name: 'Texto con tabla médica',
    category: 'Fundamentos',
    description: 'Encabezado clínico y tabla de diagnóstico diferencial.',
    build: () => {
      const table = createTableBlock({
        headers: ['Epitelio', 'Rasgo de identificación', 'Ejemplo'],
        rows: [
          ['Plano simple', 'Una capa de células aplanadas', 'Alvéolos'],
          ['Cúbico simple', 'Una capa de células de altura y ancho similares', 'Túbulos renales'],
          ['Plano estratificado', 'Varias capas con células superficiales aplanadas', 'Esófago'],
        ],
        accentColor: '#d4eafa',
      });
      table.props.striped = true;
      table.props.bordered = true;
      return section(sky, [
        header('Diagnóstico diferencial', 'Compara el número de capas y la forma de las células superficiales.', sky),
        createLeafPlacedBlock(table),
      ], '#f6fbff');
    },
  },
  {
    id: 'tarjetas-horizontales',
    name: 'Tarjetas horizontales',
    category: 'Fundamentos',
    description: 'Filas de identificación con una etiqueta de color y una explicación por tejido.',
    build: () => section(green, [
      header('Epitelios por número de capas', 'Usa las etiquetas para localizar el rasgo que debes comprobar en cada caso.', green),
      tissueRow(green, 'Una capa', 'Epitelio simple', 'Todas las células contactan con la lámina basal y alcanzan la superficie libre.'),
      tissueRow(indigo, 'Varias capas', 'Epitelio estratificado',
        'Solo la capa basal contacta con la lámina basal. Clasifica el epitelio por las células superficiales.'),
    ], green.tint, { flow: { direction: 'column' } }),
  },
  {
    id: 'correlacion-medica',
    name: 'Dato extra y correlación médica',
    category: 'Laboratorio',
    description: 'Recuadro clínico con explicación breve y una imagen de referencia.',
    build: (media) => section(green, row(
      group([
        badge('Correlación médica', green, 'stethoscope', 'solid'),
        heading('El revestimiento del esófago', green.ink),
        paragraph('El epitelio plano estratificado no queratinizado protege frente al roce durante el paso del alimento.'),
        accentRule(green.line),
        paragraph('En la lámina, localiza primero la superficie libre y sigue el cambio de forma hacia la capa basal.', { color: green.ink }),
      ], { padding: { mode: 'uniform', value: 8 } }),
      panel(green, [
        plate(plates.stratified, 'Epitelio plano estratificado no queratinizado', green, media, '16/9'),
        paragraph('Epitelio plano estratificado no queratinizado', { color: green.ink, bold: true }),
      ], white, 12),
    )),
  },
];
