export function isTopicPracticeDisabled(name: string): boolean {
  const normalizedName = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

  return normalizedName === 'introduccion a la microscopia' ||
    normalizedName === 'tecnicas histologicas';
}
