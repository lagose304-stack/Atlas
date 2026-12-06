export const semesterHomeDefaults = {
  heroTag: 'Fin de semestre',
  heroTitle: 'Gracias por este',
  heroEmphasis: 'semestre.',
  heroIntro: 'Por las preguntas, por compartir el microscopio y por volver a enfocar',
  heroIntroEmphasis: 'hasta distinguir ese último detalle.',
  heroCollectionLabel: 'Ver las láminas',
  heroTopicLabel: 'Repasar el temario',
  heroTopicPath: '/temario',
  heroSign: 'Con cariño,',
  heroTeam: 'el equipo del laboratorio',
  heroPlateImage: '',
  heroPlateTitle: '',
  heroPlateLabel: '',
  galleryTag: 'Atlas de histología',
  galleryTitle: 'Láminas del',
  galleryEmphasis: 'semestre.',
  galleryIntro: 'Dos micrografías del Atlas para',
  galleryIntroEmphasis: 'volver a mirar con calma.',
  firstPlateTitle: '',
  firstPlateLabel: '',
  firstPlateImage: '',
  secondPlateTitle: '',
  secondPlateLabel: '',
  secondPlateImage: '',
  noteTag: 'Una nota del laboratorio',
  noteTitle: 'Hecho con tiempo, para quien',
  noteEmphasis: 'apenas empieza.',
  noteSign: 'Con cariño,',
  noteTeam: 'el creador del Atlas',
  noteLead: 'Este sitio no nació de un gran plan, sino de una necesidad: la de instructores que querían aportar algo más.',
  noteBody1: 'Sabemos lo difícil que es sentarse frente a un microscopio por primera vez, cuando todo se ve igual y nadie te dice por dónde empezar. Quisimos crear una herramienta útil para los que vienen empezando.',
  noteBody2: 'Se hizo sin financiamiento, con el trabajo de instructores que quisieron poner su granito de arena. Costó muchos días, semanas y meses, y un año entero de actualizaciones, correcciones y mejoras que casi nunca se ven, porque una buena herramienta se nota cuando funciona, no cuando presume.',
  noteBody3: 'Si este semestre te sirvió para ver lo que antes no veías, el esfuerzo valió la pena. Gracias por usarlo y por sus preguntas. No sabemos qué viene después para este sitio, pero sí que fue un gusto acompañarte. Sigue mirando con curiosidad, y hasta la próxima.',
  noteLinkLabel: 'Laboratorio de Histología · FCM UNAH',
  noteLinkPath: '/creditos',
  signoffTitle: 'Hasta la próxima',
  signoffEmphasis: 'práctica.',
  signoffBody: 'Que disfruten el descanso. Las láminas quedan aquí para cuando quieran volver a ellas.',
  signoffPrimaryLabel: 'Ir al temario',
  signoffPrimaryPath: '/temario',
  signoffSecondaryLabel: 'Evaluaciones',
  signoffSecondaryPath: '/evaluaciones',
};

export type SemesterHomeContent = typeof semesterHomeDefaults;
export type SemesterHomeField = keyof SemesterHomeContent;
export const semesterGallerySlots = ['firstPlate', 'secondPlate'] as const;
export type SemesterPlateSlot = 'heroPlate' | typeof semesterGallerySlots[number];
export const semesterTemplatePageKey = 'home-fin-de-semestre';

const storageKey = 'atlas:home-template:fin-de-semestre:v1';

export function isSemesterHomePath(value: string) {
  return /^\/(?!\/)[^\s\\]*$/.test(value);
}

export function saveSemesterHomeContent(content: SemesterHomeContent, pendingRevision?: string | null) {
  localStorage.setItem(storageKey, JSON.stringify({ ...content, pendingRevision }));
}

export function hasPendingSemesterSelection(revision: string | null): boolean {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw !== null && JSON.parse(raw)?.pendingRevision === revision;
  } catch {
    return false;
  }
}
export function readSemesterHomeContent(): SemesterHomeContent {
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) return normalizeSemesterHomeContent(JSON.parse(raw));
  } catch {
    // La plantilla base sigue disponible si el navegador no puede leer el borrador.
  }
  return { ...semesterHomeDefaults };
}

export function normalizeSemesterHomeContent(saved: unknown): SemesterHomeContent {
  const content = { ...semesterHomeDefaults };
  if (!saved || typeof saved !== 'object') return content;
  for (const field of Object.keys(content) as SemesterHomeField[]) {
    const value = (saved as Record<string, unknown>)[field];
    if (typeof value !== 'string') continue;
    if (field === 'noteTeam' && value === 'el equipo del laboratorio') continue;
    if (field.endsWith('Path') && !isSemesterHomePath(value)) continue;
    if (field.endsWith('Image') && value && !/^https:\/\//i.test(value)) continue;
    content[field] = value;
  }
  return content;
}
