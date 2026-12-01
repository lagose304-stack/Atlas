export const TOPIC_LINK_TEMPLATES = {
  weekly: { label: 'Temas de la semana' },
  base: { label: 'Texto base', ink: '#334155', paper: '#ffffff', edge: '#cbd5e1', radius: 8, lens: 4, border: 'solid' },
  intro: { label: 'Introducción', ink: '#ffffff', paper: '#183956', edge: '#183956', radius: 12, lens: 8, border: 'solid' },
  study: { label: 'Nota de estudio', ink: '#075985', paper: '#eaf6fc', edge: '#9fcfe7', radius: 5, lens: 7, border: 'start' },
  keyIdea: { label: 'Idea clave', ink: '#27634f', paper: '#edf8f3', edge: '#abcdbf', radius: 22, lens: '50%', border: 'solid' },
  framed: { label: 'Lectura enmarcada', ink: '#344e66', paper: '#f8fafc', edge: '#91a9bd', radius: 4, lens: 2, border: 'double' },
  practical: { label: 'Guía práctica', ink: '#76501a', paper: '#fff8e7', edge: '#bd9450', radius: 10, lens: 5, border: 'dashed' },
  specimen: { label: 'Detalle de lámina', ink: '#793d61', paper: '#fdf4f9', edge: '#dcb3cb', radius: 15, lens: '50%', border: 'solid' },
  quote: { label: 'Cita', ink: '#6b5035', paper: '#faf5ed', edge: '#dac7b1', radius: 4, lens: 2, border: 'bottom' },
  definition: { label: 'Definición', ink: '#255a83', paper: '#e8f2fa', edge: '#a9c9e3', radius: 12, lens: 6, border: 'start' },
} as const;

export type TopicLinkTemplateId = keyof typeof TOPIC_LINK_TEMPLATES;
export const TOPIC_LINK_TEMPLATE_IDS = Object.keys(TOPIC_LINK_TEMPLATES) as TopicLinkTemplateId[];
