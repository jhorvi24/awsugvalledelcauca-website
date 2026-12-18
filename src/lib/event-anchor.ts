/** Ancla estable para un encuentro pasado en /eventos/ (a partir de su nombre). */
export function eventAnchor(name: string): string {
  return `ev-${name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}`;
}
