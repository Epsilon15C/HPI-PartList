import { useSearchParams } from 'react-router-dom';
import ManualLibrary from '../components/ManualLibrary';
import type { LibraryState } from '../components/ManualLibrary';
import { pageNumber, pageSize } from '../../../app/routing';
import { useCatalog } from '../catalog-context';

export default function ManualLibraryPage() {
  const { manuals, selectManual } = useCatalog();
  const [params, setParams] = useSearchParams();
  const state: LibraryState = {
    q: params.get('q') || '',
    brand: params.get('marca') || '',
    manualClass: params.get('clase') || '',
    type: params.get('tipo') || '',
    model: params.get('modelo') || '',
    page: pageNumber(params.get('pagina')),
    pageSize: pageSize(params.get('tamano')),
  };
  function update(next: LibraryState) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries({
      q: next.q,
      marca: next.brand,
      clase: next.manualClass,
      tipo: next.type,
      modelo: next.model,
      pagina: next.page ? String(next.page + 1) : '',
      tamano: next.pageSize === 10 ? '' : String(next.pageSize),
    })) {
      if (value) search.set(key, value);
    }
    setParams(search, { replace: true });
  }
  return (
    <ManualLibrary
      manuals={manuals.data || []}
      loading={manuals.isPending}
      state={state}
      onState={update}
      onSelect={selectManual}
    />
  );
}
