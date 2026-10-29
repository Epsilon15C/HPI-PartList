export type AppRoute = {
  kind: 'manuals' | 'lists' | 'quote' | 'not-found';
  manualId?: string;
  code?: string;
  editable?: boolean;
  activity?: 'add' | 'review';
};

export function readRoute(pathname: string): AppRoute {
  if (pathname === '/manuales') return { kind: 'manuals' };
  const manual = /^\/manuales\/([^/]+)\/?$/.exec(pathname);
  if (manual) {
    try {
      return { kind: 'manuals', manualId: decodeURIComponent(manual[1]) };
    } catch {
      return { kind: 'not-found' };
    }
  }
  if (pathname === '/listas') return { kind: 'lists' };
  const list = /^\/listas\/(LISREP\d{4,})(?:\/(editar|agregar))?\/?$/i.exec(pathname);
  if (list)
    return {
      kind: 'quote',
      code: list[1].toUpperCase(),
      editable: Boolean(list[2]),
      activity: list[2] === 'agregar' ? 'add' : 'review',
    };
  return { kind: 'not-found' };
}

export function pageNumber(value: string | null) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number - 1 : 0;
}
export function pageSize(value: string | null) {
  const number = Number(value);
  return [10, 20, 40].includes(number) ? number : 10;
}
