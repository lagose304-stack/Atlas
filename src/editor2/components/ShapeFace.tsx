import type { CSSProperties } from 'react';
import type { BlockStyle } from '../domain/styleSchema';
import type { ShapeEdgeAccent } from '../domain/schema';
import { blockStyleToCss } from '../domain/styleToCss';
import {
  DEFAULT_SHAPE_ACCENT, DEFAULT_SHAPE_FILL, SHAPE_FINISH_CONTROLS, SHAPE_POLYGONS, shapeFinishValue,
  type ShapeFinish, type ShapeFinishSettings, type ShapeTemplate,
} from '../domain/shapeTemplates';

const SHAPE_SHADOWS = {
  soft: '0 3px 5px',
  medium: '0 7px 10px',
  elevated: '0 12px 16px',
  glow: '0 0 12px',
} as const;

export default function ShapeFace({ shape, finish = 'plain', finishSettings, accentColor = DEFAULT_SHAPE_ACCENT,
  edgeAccent, style }: {
  shape: ShapeTemplate;
  finish?: ShapeFinish;
  finishSettings?: ShapeFinishSettings;
  accentColor?: string;
  edgeAccent?: ShapeEdgeAccent;
  style?: BlockStyle;
}) {
  const backgroundColor = style?.background?.type === 'solid' ? style.background.color : DEFAULT_SHAPE_FILL.color;
  const variables = Object.fromEntries(SHAPE_FINISH_CONTROLS[finish].map(control => [
    `--e2-shape-${control.key}`, `${shapeFinishValue(control, finishSettings?.[finish])}${control.unit}`,
  ]));
  const border = style?.border;
  const hasBorder = !!border && border.style !== 'none' && border.width > 0;
  const polygonOutline = hasBorder && SHAPE_POLYGONS.has(shape);
  const shadow = style?.shadow;
  const shadowFilter = shadow && shadow !== 'none'
    ? `drop-shadow(${SHAPE_SHADOWS[shadow]} color-mix(in srgb, ${style?.shadowColor ?? '#0f172a'} 32%, transparent))`
    : undefined;
  const cornerStyle = shape === 'rectangle' || shape === 'rounded' ? style?.radius : undefined;
  const accent = edgeAccent && (
    <span className="e2-shape-edge-accent" data-side={edgeAccent.side}
      style={{
        backgroundColor: edgeAccent.color, '--e2-shape-edge-width': `${edgeAccent.width}px`,
        '--e2-shape-edge-inset': `${edgeAccent.inset ?? 0}px`,
      } as CSSProperties} />
  );
  return (
    <span className="e2-shape-frame" aria-hidden="true" style={{ filter: shadowFilter, opacity: style?.opacity }}>
      <span className="e2-shape-face" data-shape={shape} data-finish={finish} data-polygon-outline={polygonOutline || undefined}
        data-outline-override={(finish === 'outline' && !!border) || undefined}
        style={{
          ...variables, ...blockStyleToCss({ radius: cornerStyle }),
          '--e2-shape-fill': backgroundColor, '--e2-shape-accent': accentColor,
          '--e2-shape-border-width': hasBorder ? `${border.width}px` : undefined,
          '--e2-shape-border-color': hasBorder ? border.color : undefined,
        } as CSSProperties}>
        {polygonOutline ? <span className="e2-shape-paint" data-finish={finish === 'outline' ? 'plain' : finish}>{accent}</span> : accent}
        {hasBorder && !polygonOutline && <span className="e2-shape-outline"
          style={{ border: `${border.width}px ${border.style} ${border.color}` }} />}
      </span>
    </span>
  );
}
