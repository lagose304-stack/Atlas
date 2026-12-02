import { expect, it } from 'vitest';
import { parseWhiteboardBackup } from './whiteboardBackup';

it('restaura los datos editables sin reutilizar IDs y valida la identidad de la placa', () => {
  const mark = { id: 5, tool: 'text', points: [{ x: 0.2, y: 0.3 }], width: 0.003, color: '#ffffff', opacity: 1, text: 'Núcleo', fontSize: 0.02, background: true };
  const backup = { version: 1, key: 'placa-A', marks: [mark] };
  const [restored] = parseWhiteboardBackup(JSON.stringify(backup), 'placa-A');
  expect(restored).toMatchObject({ tool: 'text', text: 'Núcleo', points: mark.points });
  expect(restored).not.toHaveProperty('id');
  expect(() => parseWhiteboardBackup(JSON.stringify(backup), 'placa-B')).toThrow(/otra placa/);
  expect(() => parseWhiteboardBackup(JSON.stringify({ ...backup, marks: [{ ...mark, points: [{}] }] }), 'placa-A')).toThrow(/copia editable/);
  expect(parseWhiteboardBackup(JSON.stringify({ ...backup, marks: [] }), 'placa-A')).toEqual([]);
});
