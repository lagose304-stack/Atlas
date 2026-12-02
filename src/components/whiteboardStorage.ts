import type { BoardMark } from './viewerWhiteboardGeometry';

const storeName = 'whiteboards';
type SavedWhiteboard = { revision: number; marks: BoardMark[] };

export class WhiteboardStorageConflict extends Error {}

export function whiteboardStorageKey(plateId: number | string | null | undefined, source: string): string | undefined {
  try {
    const url = new URL(source, window.location.href);
    if (!source.trim() || !['http:', 'https:'].includes(url.protocol)) return;
    url.hash = '';
    return JSON.stringify([plateId == null ? null : String(plateId), url.href]);
  } catch {
    return undefined;
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('atlas-whiteboard', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readWhiteboard(key: string): Promise<SavedWhiteboard | undefined> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(storeName).objectStore(storeName).get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function writeWhiteboard(key: string, marks: BoardMark[], revision: number): Promise<number> {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.get(key);
      const nextRevision = revision + 1;
      let conflict = false;
      request.onsuccess = () => {
        const saved: SavedWhiteboard | undefined = request.result;
        if ((saved?.revision ?? 0) !== revision) {
          conflict = true;
          transaction.abort();
          return;
        }
        // Conservar la revisión tras borrar todo impide que otra pestaña restaure una copia obsoleta.
        store.put({ revision: nextRevision, marks } satisfies SavedWhiteboard, key);
      };
      transaction.oncomplete = () => resolve(nextRevision);
      transaction.onabort = () => reject(conflict ? new WhiteboardStorageConflict() : transaction.error);
    });
  } finally {
    db.close();
  }
}
