import EndOfSemesterHome from './EndOfSemesterHome';

export const homeVersions = [
  {
    id: 'fin-de-semestre',
    title: 'Gracias por este semestre',
    description: 'Dos láminas ampliables, una dedicatoria del laboratorio y una despedida de fin de semestre.',
    Component: EndOfSemesterHome,
  },
] as const;

type HomeVersion = typeof homeVersions[number];

export const activeHomeVersionId: HomeVersion['id'] = 'fin-de-semestre';
export const ActiveHomeVersion = getHomeVersion(activeHomeVersionId)!.Component;

export function getHomeVersion(key: string | null) {
  return homeVersions.find(version => version.id === key);
}

export function homeVersionPreviewPath(id: HomeVersion['id']) {
  return `/?${new URLSearchParams({ portada: id })}`;
}

export function homeVersionEditPath(id: HomeVersion['id']) {
  return `/editor-paginas-v2/p/home?${new URLSearchParams({ editar: id })}`;
}
