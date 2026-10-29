import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { readRoute, pageNumber, pageSize as readPageSize } from '../routing';
export function useWorkspaceNavigation(getDisplayedItems: () => { id: string }[]) {
  const location = useLocation(),
    navigate = useNavigate();
  const route = readRoute(location.pathname),
    routeRef = useRef(route),
    locationRef = useRef(location);
  routeRef.current = route;
  locationRef.current = location;
  const params = new URLSearchParams(location.search);
  const nav = route.kind === 'lists' ? 'lists' : 'manuals',
    quoteMode = route.activity || 'add';
  const libraryRoute = route.kind === 'manuals' && !route.manualId;
  const catalogRoute =
    Boolean(route.kind === 'manuals' && route.manualId) ||
    Boolean(route.kind === 'quote' && route.editable && route.activity === 'add');
  const manualId = route.manualId || (catalogRoute ? params.get('manual') || '' : '');
  const section = params.get('grupo') || '',
    search = catalogRoute ? params.get('q') || '' : '';
  const groupParam = catalogRoute ? params.get('principal') || '' : '';
  const listSearch = route.kind === 'lists' ? params.get('q') || '' : '';
  const page = pageNumber(params.get('pagina')),
    pageSize = readPageSize(params.get('tamano'));
  const remembered = useRef(new Map<string, string>()),
    lastManualPath = useRef('/manuales');
  useEffect(() => {
    remembered.current.set(location.pathname, location.search);
    if (route.kind === 'manuals') lastManualPath.current = location.pathname;
  }, [location.pathname, location.search]);
  function go(path: string, replace = false) {
    void navigate(path, { replace });
  }
  function rememberedUrl(path: string) {
    return path + (remembered.current.get(path) || '');
  }
  function patchParams(patch: Record<string, string | null>) {
    const current = locationRef.current,
      next = new URLSearchParams(current.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value === null || value === '') next.delete(key);
      else next.set(key, value);
    }
    go(current.pathname + (next.size ? '?' + next.toString() : ''), true);
  }
  function setSearch(value: string) {
    patchParams({ q: value, pagina: null });
  }
  function setListSearch(value: string) {
    patchParams({ q: value, pagina: null });
  }
  function setGroup(value: string) {
    patchParams({ principal: value, grupo: null, pagina: null });
  }
  function setPage(value: number) {
    patchParams({ pagina: value ? String(value + 1) : null });
  }
  function setPageSize(value: number) {
    patchParams({ tamano: value === 10 ? null : String(value), pagina: null });
  }
  function quoteUrl(code: string, activity?: 'editar' | 'agregar', itemId?: string) {
    const path = '/listas/' + encodeURIComponent(code) + (activity ? '/' + activity : '');
    let search = remembered.current.get(path) || '';
    if (activity === 'agregar' && !search) {
      const sourcePath = lastManualPath.current;
      const selected = readRoute(sourcePath).manualId;
      const source = new URLSearchParams(selected ? remembered.current.get(sourcePath) || '' : '');
      if (selected) source.set('manual', selected);
      search = source.size ? '?' + source.toString() : '';
    }
    if (itemId) {
      const next = new URLSearchParams(search),
        index = getDisplayedItems().findIndex((item) => item.id === itemId);
      if (index >= 0) {
        next.set('pagina', String(Math.floor(index / readPageSize(next.get('tamano'))) + 1));
      }
      search = next.size ? '?' + next.toString() : '';
    }
    return path + search;
  }
  function selectManual(id: string) {
    const next = new URLSearchParams(
      routeRef.current.kind === 'manuals' && !routeRef.current.manualId
        ? ''
        : locationRef.current.search,
    );
    next.delete('grupo');
    next.delete('principal');
    next.delete('pagina');
    if (routeRef.current.kind === 'quote' && routeRef.current.editable) {
      next.set('manual', id);
      go(
        '/listas/' + routeRef.current.code + '/agregar' + (next.size ? '?' + next.toString() : ''),
      );
    } else {
      next.delete('manual');
      go('/manuales/' + id + (next.size ? '?' + next.toString() : ''));
    }
  }

  return {
    route,
    routeRef,
    location,
    nav,
    quoteMode,
    libraryRoute,
    catalogRoute,
    manualId,
    section,
    search,
    groupParam,
    listSearch,
    page,
    pageSize,
    rememberedSearch: (path: string) => remembered.current.get(path) || '',
    rememberedUrl,
    go,
    patchParams,
    setSearch,
    setListSearch,
    setGroup,
    setPage,
    setPageSize,
    quoteUrl,
    selectManual,
  };
}
