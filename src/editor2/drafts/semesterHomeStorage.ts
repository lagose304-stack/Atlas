import { canvasDocSchema, type CanvasDoc } from '../domain/schema';
import { createSemesterHomeDraft } from './semesterHome';

export const SEMESTER_DRAFT_PATH = '/borradores/inicio-fin-de-semestre/';
export const SEMESTER_DRAFT_TITLE = 'Cierre de semestre';
export const SEMESTER_DRAFT_KEY = 'atlas:local-draft:semester-home-redesign';
export const SEMESTER_DRAFT_PARAM = 'cierre-semestre';
export const SEMESTER_DRAFT_EDIT_PATH = `/editor-paginas-v2/p/home?borrador=${SEMESTER_DRAFT_PARAM}`;
const deleted = 'deleted';

export function isSemesterDraftAvailable() {
  try {
    return localStorage.getItem(SEMESTER_DRAFT_KEY) !== deleted;
  } catch {
    return true;
  }
}

export function readSemesterDraft(): CanvasDoc | null {
  try {
    const stored = localStorage.getItem(SEMESTER_DRAFT_KEY);
    if (stored === deleted) return null;
    if (stored) {
      const doc = canvasDocSchema.safeParse(JSON.parse(stored));
      if (doc.success && doc.data.pageKey === 'home' && doc.data.replacesHomeContent) return doc.data;
    }
  } catch {
    // La portada inicial sigue disponible si falla el almacenamiento local.
  }
  return createSemesterHomeDraft();
}

export function saveSemesterDraft(doc: CanvasDoc) {
  if (!isSemesterDraftAvailable()) return false;
  localStorage.setItem(SEMESTER_DRAFT_KEY, JSON.stringify(doc));
  return true;
}

export function deleteSemesterDraft() {
  localStorage.setItem(SEMESTER_DRAFT_KEY, deleted);
}

export function downloadSemesterDraft(doc: CanvasDoc) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'inicio-fin-de-semestre.editor2.json';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
