import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWhiteboardHistory } from './useWhiteboardHistory';
import { readWhiteboard, whiteboardStorageKey, writeWhiteboard } from './whiteboardStorage';
import type { BoardMark } from './viewerWhiteboardGeometry';

vi.mock('./whiteboardStorage', async () => ({
  ...await vi.importActual<typeof import('./whiteboardStorage')>('./whiteboardStorage'),
  readWhiteboard: vi.fn(),
  writeWhiteboard: vi.fn(),
}));

const mark: BoardMark = { id: 7, tool: 'text', text: 'Núcleo', points: [{ x: 0.4, y: 0.5 }], color: '#ffffff', width: 0.01, opacity: 1 };

beforeEach(() => {
  vi.stubGlobal('indexedDB', {});
  vi.resetAllMocks();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('Persistencia local de la pizarra', () => {
  it('espera las escrituras pendientes al reabrir la placa y restaura IDs sin volver a escribir', async () => {
    const read = vi.mocked(readWhiteboard);
    const write = vi.mocked(writeWhiteboard);
    read.mockResolvedValueOnce(undefined).mockResolvedValue({ revision: 1, marks: [mark] });
    let finishWrite!: (revision: number) => void;
    write.mockImplementation(() => new Promise<number>(resolve => { finishWrite = resolve; }));
    const first = renderHook(() => useWhiteboardHistory('placa-1', true));
    await waitFor(() => expect(first.result.current.status).toBe('ready'));
    act(() => first.result.current.setHistory({ marks: [mark], past: [], future: [] }));
    first.unmount();

    const second = renderHook(() => useWhiteboardHistory('placa-1', true));
    await waitFor(() => expect(write).toHaveBeenCalledWith('placa-1', [mark], 0));
    expect(read).toHaveBeenCalledTimes(1);
    expect(second.result.current.status).toBe('loading');
    await act(async () => finishWrite(1));
    expect(second.result.current.history.marks).toEqual([mark]);
    expect(second.result.current.nextId.current).toBe(8);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('mantiene los apuntes editables si falla el guardado y permite reintentar', async () => {
    vi.mocked(readWhiteboard).mockResolvedValue(undefined);
    const write = vi.mocked(writeWhiteboard).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(1);
    const { result } = renderHook(() => useWhiteboardHistory('placa-2', true));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    act(() => result.current.setHistory({ marks: [mark], past: [], future: [] }));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.history.marks).toEqual([mark]);
    act(() => result.current.retrySave());
    await waitFor(() => expect(result.current.status).toBe('saved'));
    expect(write).toHaveBeenLastCalledWith('placa-2', [mark], 0);
  });

  it('escribe la última revisión pendiente y omite estados intermedios mientras escribe', async () => {
    vi.mocked(readWhiteboard).mockResolvedValue(undefined);
    const write = vi.mocked(writeWhiteboard);
    let finishWrite!: (revision: number) => void;
    write.mockImplementationOnce(() => new Promise<number>(resolve => { finishWrite = resolve; })).mockResolvedValueOnce(2);
    const { result } = renderHook(() => useWhiteboardHistory('placa-3', true));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    act(() => result.current.setHistory({ marks: [mark], past: [], future: [] }));
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    act(() => result.current.setHistory({ marks: [mark, { ...mark, id: 8 }], past: [], future: [] }));
    act(() => result.current.setHistory({ marks: [], past: [], future: [] }));
    expect(result.current.status).toBe('saving');
    await act(async () => finishWrite(1));
    expect(write.mock.calls.map(([, marks, revision]) => [marks, revision])).toEqual([[[mark], 0], [[], 1]]);
    expect(result.current.status).toBe('saved');
  });

  it('separa placas y versiones de la foto, resuelve URLs relativas y descarta imágenes temporales', () => {
    const key = whiteboardStorageKey(1, '/placa.webp');
    expect(key).toBe(whiteboardStorageKey('1', '/placa.webp#vista'));
    expect(key).not.toBe(whiteboardStorageKey(2, '/placa.webp'));
    expect(key).not.toBe(whiteboardStorageKey(1, '/placa.webp?v=2'));
    expect(whiteboardStorageKey(undefined, '/placa.webp')).toBeDefined();
    expect(whiteboardStorageKey(1, 'blob:https://atlas.invalid/placa')).toBeUndefined();
  });
});
