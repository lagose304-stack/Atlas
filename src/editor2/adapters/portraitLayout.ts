import type { BlockStyle, LayoutIntent } from '../domain/schema';
import { GRID_COLUMNS, fromGridLine, fromGridSpan, toGridLine, toGridSpan } from '../domain/gridResolution';
import { wideIntent, type ScreenSize } from '../domain/responsive';
import type { Editor2PuckData, PuckBlockData, Editor2PuckType } from './puck';

/** Datos de presentación. Se pasan directamente a Render y no forman parte del documento. */
export type PortraitLayout = LayoutIntent & {
  portrait?: true;
  portraitInset?: boolean;
  portraitShapeAspect?: number;
};

type Box = { x: number; y: number; width: number; height: number };
type Entry = { item: PuckBlockData; index: number; box: Box };
type Placement = { row: number; rows: number; col: number; span: number };
type Direction = 'grid' | 'row' | 'column' | 'overlay';

const fullRow = new Set<Editor2PuckType>(['canvas', 'table', 'examCarousel', 'tabs', 'accordion', 'divider']);
const roomy = new Set<Editor2PuckType>(['box', 'topicLink', 'compare', 'carousel', 'video']);

function overlaps(a: Box, b: Box) {
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x));
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  return width * height;
}

function sourceBoxes(items: PuckBlockData[], direction: Direction): Entry[] {
  const entries = items.map((item, index): Entry => {
    const intent = wideIntent(item.props.layout);
    const section = item.type === 'canvas';
    return {
      item, index,
      box: {
        x: section ? 0 : intent.start === undefined ? -1 : toGridLine(intent.start) - 1,
        y: section || intent.row === undefined ? -1 : toGridLine(intent.row) - 1,
        width: section ? GRID_COLUMNS : toGridSpan(intent.span),
        height: section || intent.rowSpan === undefined ? 1 : toGridSpan(intent.rowSpan),
      },
    };
  });
  if (direction === 'column' || direction === 'overlay') {
    return entries.map(({ box, ...entry }) => ({
      ...entry, box: { x: 0, y: direction === 'column' ? entry.index : 0, width: GRID_COLUMNS, height: 1 },
    }));
  }

  const occupied = new Map<number, Box[]>();
  function reserve(box: Box) {
    for (let row = box.y; row < box.y + box.height; row++) {
      const boxes = occupied.get(row) ?? [];
      boxes.push(box);
      occupied.set(row, boxes);
    }
  }
  function fits(box: Box) {
    if (box.x + box.width > GRID_COLUMNS) return false;
    for (let row = box.y; row < box.y + box.height; row++) {
      if (occupied.get(row)?.some(other => box.x < other.x + other.width && other.x < box.x + box.width)) return false;
    }
    return true;
  }
  if (direction === 'grid') {
    entries.filter(({ box }) => box.x >= 0 && box.y >= 0).forEach(({ box }) => reserve(box));
  }
  let cursorRow = 0;
  let cursorCol = 0;
  for (const { box } of entries) {
    if (direction === 'grid' && box.x >= 0 && box.y >= 0) continue;
    if (direction === 'row') {
      box.x = -1;
      box.y = -1;
    }
    const fixedRow = box.y >= 0;
    const fixedCol = box.x >= 0;
    let y = fixedRow ? box.y : cursorRow;
    let x = fixedCol ? box.x : fixedRow ? 0 : cursorCol;
    if (fixedCol && x < cursorCol && !fixedRow) y++;
    while (!fits({ ...box, x, y })) {
      if (fixedCol || x + box.width >= GRID_COLUMNS) {
        if (fixedRow) { x = 0; break; }
        y++;
        if (!fixedCol) x = 0;
      } else x++;
    }
    box.x = x;
    box.y = y;
    reserve(box);
    if (!fixedRow) { cursorRow = y; cursorCol = x; }
  }
  return entries;
}

function backgroundFor(shape: Entry, target: Entry) {
  const shapeRank = shape.item.props.layout.layer ?? 0;
  const targetRank = target.item.props.layout.layer ?? Infinity;
  if (shapeRank > targetRank) return false;
  const area = overlaps(shape.box, target.box);
  return area >= target.box.width * target.box.height * 0.5;
}

function canPair(left: Entry, right: Entry, width: number) {
  return !fullRow.has(left.item.type) && !fullRow.has(right.item.type) &&
    (width >= 790 || (!roomy.has(left.item.type) && !roomy.has(right.item.type))) &&
    left.box.y < right.box.y + right.box.height && right.box.y < left.box.y + left.box.height &&
    (left.box.x + left.box.width <= right.box.x || right.box.x + right.box.width <= left.box.x);
}

function portraitAppearance(style: BlockStyle | undefined): BlockStyle | undefined {
  if (!style?.padding) return style;
  const { padding } = style;
  const fit = (value?: number) => value === undefined ? undefined : Math.min(value, 24);
  return { ...style, padding: {
    ...padding,
    value: fit(padding.value), x: fit(padding.x), y: fit(padding.y),
    t: fit(padding.t), r: fit(padding.r), b: fit(padding.b), l: fit(padding.l),
  } };
}

function portraitContainerStyle(style: BlockStyle | undefined): BlockStyle | undefined {
  if (!style) return style;
  const { flow: _flow, responsive, ...appearance } = style;
  const { mobile, tablet } = responsive ?? {};
  return {
    ...appearance,
    responsive: {
      ...(mobile && { mobile: { ...mobile, direction: 'grid' } }),
      ...(tablet && { tablet: { ...tablet, direction: 'grid' } }),
    },
  };
}

function innerWidth(width: number, style: BlockStyle | undefined) {
  const max = style?.maxWidth && style.maxWidth !== 'full' ? Number(style.maxWidth) : width;
  const padding = style?.padding;
  const horizontalPadding = padding?.mode === 'uniform' ? 2 * (padding.value ?? 0)
    : padding?.mode === 'axis' ? 2 * (padding.x ?? 0)
    : (padding?.l ?? 0) + (padding?.r ?? 0);
  return Math.max(0, Math.min(width, max) - horizontalPadding);
}

function projectSlots(items: PuckBlockData[], screen: Exclude<ScreenSize, 'desktop'>, width: number, direction: Direction = 'grid'): PuckBlockData[] {
  const source = sourceBoxes(items, direction);
  const foreground = source.filter(({ item }) => item.type !== 'shape');
  const decorations = new Map<Entry, Entry[]>();
  for (const entry of source) {
    if (entry.item.type !== 'shape') continue;
    const covered = foreground.filter(target => backgroundFor(entry, target));
    if (covered.length) decorations.set(entry, covered);
  }
  const inset = new Set([...decorations.values()].flat());
  const reading = source
    .filter(entry => !decorations.has(entry))
    .sort((a, b) => a.box.y - b.box.y || a.box.x - b.box.x || a.index - b.index);
  const placements = new Map<Entry, Placement>();
  for (let index = 0, row = 1; index < reading.length; index++, row++) {
    const first = reading[index];
    const second = screen === 'tablet' && width >= 660 ? reading[index + 1] : undefined;
    if (second && canPair(first, second, width)) {
      const [left, right] = first.box.x <= second.box.x ? [first, second] : [second, first];
      placements.set(left, { row, rows: 1, col: 1, span: 23 });
      placements.set(right, { row, rows: 1, col: 26, span: 23 });
      index++;
    } else placements.set(first, { row, rows: 1, col: 1, span: GRID_COLUMNS });
  }

  function project(entry: Entry, pos: Placement, decoration = false): PuckBlockData {
    const { item, box } = entry;
    const { layer: _layer, base: _base, md: _md, lg: _lg, ...metadata } = item.props.layout;
    const layout: PortraitLayout = {
      ...metadata,
      portrait: true,
      base: {
        span: fromGridSpan(pos.span),
        start: fromGridLine(pos.col),
        row: fromGridLine(pos.row),
        ...(decoration ? { rowSpan: fromGridSpan(pos.rows) } : {}),
      },
      ...(inset.has(entry) ? { portraitInset: true } : {}),
      ...(item.type === 'shape' ? (decoration ? { layer: 1 } : {
        portraitShapeAspect: Math.min(8, Math.max(0.75, box.width / box.height)),
      }) : {}),
    };
    const appearance = portraitAppearance(item.props.style);
    const style = screen === 'mobile' && appearance?.maxWidth ? { ...appearance, maxWidth: undefined } : appearance;
    const childWidth = innerWidth(width * pos.span / GRID_COLUMNS, style) - 32;
    if (item.type === 'box' || item.type === 'canvas') {
      return { ...item, props: {
        ...item.props,
        layout,
        style: portraitContainerStyle(style),
        content: projectSlots(item.props.content, screen, childWidth, style?.flow?.direction),
      } } as PuckBlockData;
    }
    if (item.type === 'tabs' || item.type === 'accordion') {
      return { ...item, props: { ...item.props, layout, style, items: item.props.items.map(panel => ({
        ...panel, content: projectSlots(panel.content ?? [], screen, childWidth),
      })) } } as PuckBlockData;
    }
    if (item.type === 'carousel') {
      const showArrows = item.props.showArrows === false && item.props.showDots === false ? true : item.props.showArrows;
      return { ...item, props: { ...item.props, layout, style, fit: 'contain', showArrows } };
    }
    if (item.type === 'compare' || item.type === 'gif' || item.type === 'image') {
      return { ...item, props: { ...item.props, layout, style, fit: 'contain' } } as PuckBlockData;
    }
    return { ...item, props: { ...item.props, layout, style } } as PuckBlockData;
  }

  const backgrounds = [...decorations].sort(([a], [b]) =>
    (a.item.props.layout.layer ?? 0) - (b.item.props.layout.layer ?? 0) || a.index - b.index);
  return [
    ...backgrounds.map(([shape, covered]) => {
      const boxes = covered.map(entry => placements.get(entry)!);
      const col = Math.min(...boxes.map(box => box.col));
      const row = Math.min(...boxes.map(box => box.row));
      return project(shape, {
        col, row,
        rows: Math.max(...boxes.map(box => box.row)) - row + 1,
        span: Math.max(...boxes.map(box => box.col + box.span)) - col,
      }, true);
    }),
    ...[...placements].map(([entry, position]) => project(entry, position)),
  ];
}

export function portraitLayout(data: Editor2PuckData, screen: Exclude<ScreenSize, 'desktop'>, width: number): Editor2PuckData {
  return { ...data, content: projectSlots(data.content, screen, width) };
}
