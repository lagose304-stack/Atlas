import { useLayoutEffect, useRef, useState } from 'react';
import type { BoardMark } from './viewerWhiteboardGeometry';
import { readWhiteboard, WhiteboardStorageConflict, writeWhiteboard } from './whiteboardStorage';

type History = { marks: BoardMark[]; past: BoardMark[][]; future: BoardMark[][] };
type SaveStatus = 'temporary' | 'loading' | 'ready' | 'saving' | 'saved' | 'unavailable' | 'error' | 'conflict';
const writesByKey = new Map<string, Promise<void>>();

// El visor monta una pizarra distinta cuando cambia la identidad de almacenamiento.
export function useWhiteboardHistory(key: string | undefined, canRestore: boolean) {
  const [history, setHistory] = useState<History>({ marks: [], past: [], future: [] });
  const [status, setStatus] = useState<SaveStatus>(() => {
    if (!key) return 'temporary';
    return typeof indexedDB === 'undefined' ? 'unavailable' : 'loading';
  });
  const nextId = useRef(0);
  const mounted = useRef(false);
  const lastQueued = useRef(history.marks);
  const revision = useRef<number | undefined>(undefined);
  const pendingMarks = useRef<BoardMark[] | null>(null);
  const writing = useRef(false);
  const conflict = useRef(false);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const loading = status === 'loading';
  useLayoutEffect(() => {
    if (!key || !canRestore || !loading) return;
    let cancelled = false;
    Promise.resolve(writesByKey.get(key)).then(() => readWhiteboard(key)).then(saved => {
      if (cancelled) return;
      revision.current = saved?.revision ?? 0;
      if (saved?.marks.length) {
        nextId.current = saved.marks.reduce((next, mark) => Math.max(next, mark.id + 1), 0);
        lastQueued.current = saved.marks;
        setHistory({ marks: saved.marks, past: [], future: [] });
      }
      setStatus(saved?.marks.length ? 'saved' : 'ready');
    }).catch(() => {
      if (!cancelled) setStatus('unavailable');
    });
    return () => { cancelled = true; };
  }, [key, canRestore, loading]);

  const enqueueSave = (marks: BoardMark[]) => {
    if (!key || revision.current === undefined || conflict.current) return;
    lastQueued.current = marks;
    pendingMarks.current = marks;
    if (writing.current) return;
    writing.current = true;
    setStatus('saving');
    const write = Promise.resolve(writesByKey.get(key)).then(async () => {
      let result: SaveStatus = 'saved';
      try {
        while (pendingMarks.current) {
          const snapshot = pendingMarks.current;
          pendingMarks.current = null;
          try {
            revision.current = await writeWhiteboard(key, snapshot, revision.current ?? 0);
            result = 'saved';
          } catch (error) {
            if (error instanceof WhiteboardStorageConflict) {
              conflict.current = true;
              pendingMarks.current = null;
              result = 'conflict';
              break;
            }
            result = 'error';
          }
        }
      } finally {
        if (writesByKey.get(key) === write) writesByKey.delete(key);
        writing.current = false;
        if (mounted.current) setStatus(result);
      }
    });
    writesByKey.set(key, write);
  };

  useLayoutEffect(() => {
    if (lastQueued.current !== history.marks) enqueueSave(history.marks);
  }, [history.marks]);

  return { history, setHistory, status, nextId, retrySave: () => enqueueSave(history.marks) };
}
