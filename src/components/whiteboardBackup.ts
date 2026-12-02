import type { BoardMark, WhiteboardTool } from './viewerWhiteboardGeometry';

const tools = new Set<WhiteboardTool>(['pen', 'highlight', 'arrow', 'line', 'ellipse', 'rectangle', 'text']);

function isMark(value: unknown): value is BoardMark {
  if (!value || typeof value !== 'object') return false;
  const mark = value as Partial<BoardMark>;
  if (!mark.tool || !tools.has(mark.tool) || typeof mark.color !== 'string' || !/^#[\da-f]{6}$/i.test(mark.color)) return false;
  if (typeof mark.width !== 'number' || !Number.isFinite(mark.width) || mark.width <= 0) return false;
  if (typeof mark.opacity !== 'number' || !Number.isFinite(mark.opacity) || mark.opacity < 0 || mark.opacity > 1) return false;
  if (!Array.isArray(mark.points) || !mark.points.length || !mark.points.every(point => point && Number.isFinite(point.x) && Number.isFinite(point.y))) return false;
  if (mark.tool === 'text') {
    return mark.points.length === 1 && typeof mark.text === 'string' && mark.text.length <= 500 &&
      typeof mark.fontSize === 'number' && Number.isFinite(mark.fontSize) && mark.fontSize > 0 &&
      typeof mark.background === 'boolean';
  }
  return mark.tool === 'pen' || mark.tool === 'highlight' || mark.points.length === 2;
}

export function createWhiteboardBackup(key: string, marks: BoardMark[]) {
  return new Blob([JSON.stringify({ version: 1, key, marks })], { type: 'application/json' });
}

export function parseWhiteboardBackup(text: string, key: string): Omit<BoardMark, 'id'>[] {
  const invalid = 'El archivo no es una copia editable de Atlas.';
  let backup: { version?: unknown; key?: unknown; marks?: unknown } | null;
  try { backup = JSON.parse(text); } catch { throw new Error(invalid); }
  if (!backup || backup.version !== 1 || !Array.isArray(backup.marks) || !backup.marks.every(isMark)) throw new Error(invalid);
  if (backup.key !== key) throw new Error('La copia pertenece a otra placa o a otra versión de la foto.');
  return backup.marks.map(({ tool, points, color, width, opacity, text, fontSize, background }) => ({
    tool, points: points.map(({ x, y }) => ({ x, y })), color, width, opacity,
    ...(tool === 'text' ? { text, fontSize, background } : {}),
  }));
}
