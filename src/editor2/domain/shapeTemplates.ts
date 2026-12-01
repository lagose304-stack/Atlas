import type { BlockStyle } from './styleSchema';

export const SHAPE_TEMPLATES = {
  rectangle: 'Rectángulo',
  rounded: 'Rectángulo redondeado',
  ellipse: 'Círculo / elipse',
  capsule: 'Cápsula',
  arch: 'Arco',
  drop: 'Gota',
  diamond: 'Rombo',
  hexagon: 'Hexágono',
  chamfer: 'Biselado',
  parallelogram: 'Paralelogramo',
} as const;

export type ShapeTemplate = keyof typeof SHAPE_TEMPLATES;
export const SHAPE_TEMPLATE_IDS = Object.keys(SHAPE_TEMPLATES) as ShapeTemplate[];

export const SHAPE_FINISHES = {
  plain: 'Liso',
  outline: 'Contorno',
  linear: 'Degradado',
  radial: 'Luz suave',
  split: 'Bicolor',
  stripes: 'Rayado',
  dots: 'Punteado',
  grid: 'Cuadrícula',
  ruled: 'Líneas finas',
  relief: 'Relieve',
} as const;

export type ShapeFinish = keyof typeof SHAPE_FINISHES;
export const SHAPE_FINISH_IDS = Object.keys(SHAPE_FINISHES) as ShapeFinish[];

export const SHAPE_SETTING_KEYS = ['spacing', 'thickness', 'diameter', 'angle', 'balance', 'spread', 'strength', 'depth'] as const;
type ShapeSetting = (typeof SHAPE_SETTING_KEYS)[number];
export type ShapeFinishOptions = Partial<Record<ShapeSetting, number>>;
export type ShapeFinishSettings = Partial<Record<ShapeFinish, ShapeFinishOptions>>;

type ShapeFinishControl = {
  key: ShapeSetting;
  label: string;
  unit: 'px' | 'deg' | '%';
  min: number;
  max: number;
  initial: number;
};

export const SHAPE_FINISH_CONTROLS: Record<ShapeFinish, readonly ShapeFinishControl[]> = {
  plain: [],
  outline: [{ key: 'thickness', label: 'Grosor del contorno', unit: 'px', min: 1, max: 20, initial: 2 }],
  linear: [
    { key: 'angle', label: 'Ángulo del degradado', unit: 'deg', min: 0, max: 360, initial: 145 },
    { key: 'strength', label: 'Intensidad del degradado', unit: '%', min: 5, max: 80, initial: 38 },
  ],
  radial: [
    { key: 'spread', label: 'Tamaño de la luz', unit: '%', min: 5, max: 85, initial: 25 },
    { key: 'strength', label: 'Intensidad de la luz', unit: '%', min: 5, max: 80, initial: 38 },
  ],
  split: [
    { key: 'angle', label: 'Ángulo de la división', unit: 'deg', min: 0, max: 360, initial: 125 },
    { key: 'balance', label: 'Proporción del relleno', unit: '%', min: 10, max: 90, initial: 56 },
  ],
  stripes: [
    { key: 'spacing', label: 'Separación de las rayas', unit: 'px', min: 2, max: 64, initial: 8 },
    { key: 'thickness', label: 'Grosor de las rayas', unit: 'px', min: 1, max: 24, initial: 3 },
    { key: 'angle', label: 'Ángulo de las rayas', unit: 'deg', min: 0, max: 360, initial: 135 },
  ],
  dots: [
    { key: 'spacing', label: 'Separación entre puntos', unit: 'px', min: 2, max: 64, initial: 7 },
    { key: 'diameter', label: 'Diámetro de los puntos', unit: 'px', min: 1, max: 24, initial: 2 },
  ],
  grid: [
    { key: 'spacing', label: 'Tamaño de celda', unit: 'px', min: 10, max: 64, initial: 12 },
    { key: 'thickness', label: 'Grosor de la cuadrícula', unit: 'px', min: 1, max: 8, initial: 1 },
  ],
  ruled: [
    { key: 'spacing', label: 'Separación de las líneas', unit: 'px', min: 2, max: 64, initial: 7 },
    { key: 'thickness', label: 'Grosor de las líneas', unit: 'px', min: 1, max: 16, initial: 1 },
  ],
  relief: [
    { key: 'depth', label: 'Profundidad del relieve', unit: '%', min: 5, max: 45, initial: 24 },
    { key: 'strength', label: 'Intensidad del relieve', unit: '%', min: 5, max: 80, initial: 38 },
  ],
};

export function shapeFinishValue(control: ShapeFinishControl, options?: ShapeFinishOptions): number {
  return Math.max(control.min, Math.min(control.max, options?.[control.key] ?? control.initial));
}

export const DEFAULT_SHAPE_FILL = { type: 'solid', color: '#dbeafe' } satisfies BlockStyle['background'];
export const DEFAULT_SHAPE_ACCENT = '#4572a0';
export const SHAPE_POLYGONS = new Set<ShapeTemplate>(['diamond', 'hexagon', 'chamfer', 'parallelogram']);
export const SHAPE_ACCENT_SIDES = {
  left: 'Izquierda',
  right: 'Derecha',
  top: 'Arriba',
  bottom: 'Abajo',
} as const;
