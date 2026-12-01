import { canvasDocSchema, type CanvasDoc } from '../domain/schema';

export type PendingDraft = {
  doc: CanvasDoc;
  updatedAt: string | null;
  baseVersionId: string | null;
};

const memoryFallback = new Map<string, PendingDraft | null>();

export function draftStorageKey(actorId: number, pageKey: string): string {
  return `atlas:editor2:pending:${actorId}:${pageKey}`;
}

export function readPendingDraft(key: string, pageKey: string): PendingDraft | null {
  if (memoryFallback.has(key)) return memoryFallback.get(key) ?? null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const { doc, updatedAt, baseVersionId } = JSON.parse(raw);
    const parsed = canvasDocSchema.safeParse(doc);
    if (!parsed.success || parsed.data.pageKey !== pageKey) return null;
    if (updatedAt !== null && (typeof updatedAt !== 'string' || !Number.isFinite(Date.parse(updatedAt)))) return null;
    if (baseVersionId !== null && typeof baseVersionId !== 'string') return null;
    return { doc: parsed.data, updatedAt, baseVersionId };
  } catch {
    return null;
  }
}

export function writePendingDraft(key: string, draft: PendingDraft | null): void {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
    memoryFallback.delete(key);
  } catch {
    memoryFallback.set(key, draft);
  }
}
