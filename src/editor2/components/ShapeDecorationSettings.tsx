import { Square } from 'lucide-react';
import type { ShapeEdgeAccent } from '../domain/schema';
import type { BlockStyle, BorderStyle, ShadowPreset } from '../domain/styleSchema';
import { DEFAULT_SHAPE_ACCENT, SHAPE_ACCENT_SIDES, SHAPE_POLYGONS, type ShapeTemplate } from '../domain/shapeTemplates';
import InspectorDialog from './InspectorDialog';

const DEFAULT_BORDER: BorderStyle = { style: 'solid', width: 2, color: DEFAULT_SHAPE_ACCENT };
const DEFAULT_EDGE: ShapeEdgeAccent = { side: 'left', width: 8, color: DEFAULT_SHAPE_ACCENT };
const STROKES = { solid: 'Continuo', dashed: 'Guiones', dotted: 'Puntos' } as const;
const SHADOWS: Record<ShadowPreset, string> = {
  none: 'Ninguna', soft: 'Suave', medium: 'Media', elevated: 'Elevada', glow: 'Resplandor',
};

export default function ShapeDecorationSettings({ shape, style, edgeAccent, initialBorder, onStyleChange, onEdgeChange }: {
  shape: ShapeTemplate;
  style: BlockStyle;
  edgeAccent?: ShapeEdgeAccent;
  initialBorder?: BorderStyle;
  onStyleChange: (patch: Partial<BlockStyle>) => void;
  onEdgeChange: (accent?: ShapeEdgeAccent) => void;
}) {
  const border = style.border ?? initialBorder ?? DEFAULT_BORDER;
  const borderOn = !!(style.border ?? initialBorder) && border.style !== 'none' && border.width > 0;
  const polygon = SHAPE_POLYGONS.has(shape);
  const shadow = style.shadow ?? 'none';
  const radius = style.radius?.value ?? (shape === 'rounded' ? 24 : 0);

  return (
    <InspectorDialog label="Bordes y acentos" icon={<Square size={14} aria-hidden="true" />}>
      <div className="e2-shape-decoration-settings">
        <fieldset className="e2-shape-finish-controls">
          <legend>Contorno</legend>
          <label className="e2-shape-decoration-settings__toggle">
            <input type="checkbox" checked={borderOn}
              onChange={event => onStyleChange({ border: { ...border,
                style: event.target.checked ? 'solid' : 'none',
              } })} />
            Mostrar contorno
          </label>
          {borderOn && (
            <>
              {!polygon && (
                <label className="e2-layout-field__control">
                  <span>Trazo del contorno</span>
                  <select value={border.style} onChange={event => onStyleChange({
                    border: { ...border, style: event.target.value as keyof typeof STROKES },
                  })}>
                    {Object.entries(STROKES).map(([stroke, label]) => <option key={stroke} value={stroke}>{label}</option>)}
                  </select>
                </label>
              )}
              <label className="e2-color-chip">
                <input type="color" aria-label="Color del contorno" value={border.color}
                  onChange={event => onStyleChange({ border: { ...border, color: event.target.value } })} />
                <span>Color</span>
              </label>
              <label className="e2-design-slider">
                <span>Grosor del contorno · {border.width} px</span>
                <input type="range" aria-label="Grosor del borde exterior" min={1} max={16} value={border.width}
                  onChange={event => onStyleChange({ border: { ...border, width: Number(event.target.value) } })} />
              </label>
            </>
          )}
        </fieldset>
        <fieldset className="e2-shape-finish-controls">
          <legend>Línea de acento</legend>
          <label className="e2-shape-decoration-settings__toggle">
            <input type="checkbox" checked={!!edgeAccent}
              onChange={event => onEdgeChange(event.target.checked ? DEFAULT_EDGE : undefined)} />
            Mostrar línea de acento
          </label>
          {edgeAccent && (
            <>
              <label className="e2-layout-field__control">
                <span>Lado de la línea</span>
                <select value={edgeAccent.side} onChange={event =>
                  onEdgeChange({ ...edgeAccent, side: event.target.value as ShapeEdgeAccent['side'] })}>
                  {Object.entries(SHAPE_ACCENT_SIDES).map(([side, label]) => <option key={side} value={side}>{label}</option>)}
                </select>
              </label>
              <label className="e2-color-chip">
                <input type="color" aria-label="Color de la línea de acento" value={edgeAccent.color}
                  onChange={event => onEdgeChange({ ...edgeAccent, color: event.target.value })} />
                <span>Color</span>
              </label>
              <label className="e2-design-slider">
                <span>Grosor de la línea · {edgeAccent.width} px</span>
                <input type="range" aria-label="Grosor de la línea de acento" min={1} max={32} value={edgeAccent.width}
                  onChange={event => onEdgeChange({ ...edgeAccent, width: Number(event.target.value) })} />
              </label>
              <label className="e2-design-slider">
                <span>Separación del borde · {edgeAccent.inset ?? 0} px</span>
                <input type="range" aria-label="Separación de la línea del borde" min={0} max={24} value={edgeAccent.inset ?? 0}
                  onChange={event => onEdgeChange({ ...edgeAccent, inset: Number(event.target.value) })} />
              </label>
            </>
          )}
        </fieldset>
        <fieldset className="e2-shape-finish-controls">
          <legend>Esquinas y sombra</legend>
          {(shape === 'rectangle' || shape === 'rounded') && (
            <label className="e2-design-slider">
              <span>Radio de esquinas · {radius} px</span>
              <input type="range" aria-label="Radio de esquinas" min={0} max={64} value={radius}
                onChange={event => onStyleChange({ radius: { mode: 'uniform', value: Number(event.target.value) } })} />
            </label>
          )}
          <label className="e2-layout-field__control">
            <span>Sombra</span>
            <select value={shadow} onChange={event => onStyleChange({ shadow: event.target.value as ShadowPreset })}>
              {Object.entries(SHADOWS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          {shadow !== 'none' && (
            <label className="e2-color-chip">
              <input type="color" aria-label="Color de la sombra" value={style.shadowColor ?? '#0f172a'}
                onChange={event => onStyleChange({ shadowColor: event.target.value })} />
              <span>Color</span>
            </label>
          )}
        </fieldset>
      </div>
    </InspectorDialog>
  );
}
