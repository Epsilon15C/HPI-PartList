import { useEffect } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { Manual } from '../types';
import Pagination from '../../../shared/components/Pagination';
import { availablePdfPages, hasDemoPdf } from './PdfDemoNotice';

export type LibraryState = {
  q: string;
  brand: string;
  manualClass: string;
  type: string;
  model: string;
  page: number;
  pageSize: number;
};
export const emptyLibrary: LibraryState = {
  q: '',
  brand: '',
  manualClass: '',
  type: '',
  model: '',
  page: 0,
  pageSize: 10,
};
function normalized(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
export function manualPartNumber(manual: Manual) {
  return manual.part_number_applicable === false
    ? 'No aplica'
    : manual.part_number || 'Sin especificar';
}

export default function ManualLibrary({
  manuals,
  loading,
  state,
  onState,
  onSelect,
  selectedId,
  selectLabel = 'Consultar repuestos',
}: {
  manuals: Manual[];
  loading: boolean;
  state: LibraryState;
  onState: (state: LibraryState) => void;
  onSelect: (id: string) => void;
  selectedId?: string;
  selectLabel?: string;
}) {
  const tokens = normalized(state.q).split(' ').filter(Boolean);
  const filtered = manuals.filter((manual) => {
    if (state.brand && manual.manufacturer !== state.brand) return false;
    if (state.manualClass && manual.manual_class !== state.manualClass) return false;
    if (state.type && manual.equipment_type !== state.type) return false;
    if (state.model && manual.model !== state.model) return false;
    const text = normalized(
      [
        manual.title,
        manual.code,
        manual.manufacturer,
        manual.manual_class,
        manual.equipment_type,
        manual.model,
        manual.part_number,
        manual.document_code,
        manual.edition_revision,
        ...(manual.search_aliases || []),
      ]
        .filter(Boolean)
        .join(' '),
    );
    const compact = text.replace(/ /g, '');
    return tokens.every((token) => text.includes(token) || compact.includes(token));
  });
  const last = Math.max(0, Math.ceil(filtered.length / state.pageSize) - 1),
    page = Math.min(state.page, last);
  useEffect(() => {
    if (!loading && state.page > last) onState({ ...state, page: last });
  }, [loading, state.page, last]);
  const options = (field: keyof Manual) =>
    Array.from(
      new Set(
        manuals
          .map((manual) => manual[field])
          .filter((value): value is string => typeof value === 'string' && Boolean(value)),
      ),
    ).sort((a, b) => a.localeCompare(b, 'es'));
  const change = (patch: Partial<LibraryState>) => onState({ ...state, ...patch, page: 0 });
  const hasFilters = Boolean(
    state.q || state.brand || state.manualClass || state.type || state.model,
  );
  return (
    <section className="manual-library" aria-label="Biblioteca de manuales">
      <div className="library-controls">
        <label className="search-box">
          <Search size={18} />
          <input
            type="search"
            aria-label="Buscar manual"
            placeholder="Buscar marca, modelo, N/P o documento…"
            value={state.q}
            onChange={(event) => change({ q: event.target.value })}
          />
          {state.q && (
            <button aria-label="Limpiar búsqueda de manuales" onClick={() => change({ q: '' })}>
              <X size={14} />
            </button>
          )}
        </label>
        <div className="library-filters">
          <label>
            Marca
            <select
              aria-label="Filtrar manuales por marca"
              value={state.brand}
              onChange={(event) => change({ brand: event.target.value })}
            >
              <option value="">Todas las marcas</option>
              {options('manufacturer').map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Clase
            <select
              aria-label="Filtrar manuales por clase"
              value={state.manualClass}
              onChange={(event) => change({ manualClass: event.target.value })}
            >
              <option value="">Todas las clases</option>
              {options('manual_class').map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Tipo
            <select
              aria-label="Filtrar manuales por tipo"
              value={state.type}
              onChange={(event) => change({ type: event.target.value })}
            >
              <option value="">Todos los tipos</option>
              {options('equipment_type').map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
          <label>
            Modelo
            <select
              aria-label="Filtrar manuales por modelo"
              value={state.model}
              onChange={(event) => change({ model: event.target.value })}
            >
              <option value="">Todos los modelos</option>
              {options('model').map((value) => (
                <option key={value}>{value}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <div className="library-results">
        <span>
          {filtered.length} {filtered.length === 1 ? 'manual' : 'manuales'}
          {hasFilters
            ? filtered.length === 1
              ? ' encontrado'
              : ' encontrados'
            : filtered.length === 1
              ? ' disponible'
              : ' disponibles'}
        </span>
        {hasFilters && (
          <button
            className="text-button"
            onClick={() => onState({ ...emptyLibrary, pageSize: state.pageSize })}
          >
            Limpiar filtros
          </button>
        )}
      </div>
      <div
        className="library-table-scroll"
        tabIndex={0}
        role="region"
        aria-label="Manuales disponibles; desplazamiento horizontal disponible"
      >
        <table className="library-table">
          <colgroup>
            <col />
            <col style={{ width: 120 }} />
            <col style={{ width: 150 }} />
            <col style={{ width: 125 }} />
            <col style={{ width: 110 }} />
            <col style={{ width: 185 }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Manual</th>
              <th scope="col">Marca</th>
              <th scope="col">Clase / Tipo</th>
              <th scope="col">Modelo</th>
              <th scope="col">N/P</th>
              <th scope="col">Acción</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6}>Cargando manuales…</td>
              </tr>
            ) : !filtered.length ? (
              <tr>
                <td colSpan={6}>
                  <div className="empty-state">
                    <h3>No hay manuales que coincidan</h3>
                    <p>Prueba otro modelo, número de parte o reduce los filtros.</p>
                    {hasFilters && (
                      <button
                        onClick={() => onState({ ...emptyLibrary, pageSize: state.pageSize })}
                      >
                        Limpiar filtros
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              filtered.slice(page * state.pageSize, (page + 1) * state.pageSize).map((manual) => (
                <tr
                  className="library-row"
                  data-selected={manual.id === selectedId || undefined}
                  key={manual.id}
                >
                  <td>
                    <strong>{manual.title}</strong>
                    {manual.id === selectedId && <span className="current-manual-tag">Actual</span>}
                    <p>
                      Documento: {manual.document_code || 'Sin código'} · Revisión:{' '}
                      {manual.edition_revision || 'Sin revisión'}
                    </p>
                    <small>
                      {manual.pdf_page_count} páginas
                      {hasDemoPdf(manual)
                        ? ' · PDF de demostración: 1–' + availablePdfPages(manual)
                        : ''}
                    </small>
                  </td>
                  <td>{manual.manufacturer}</td>
                  <td>
                    <strong>{manual.manual_class || 'Sin clase'}</strong>
                    <span className="library-type">{manual.equipment_type || 'Sin tipo'}</span>
                  </td>
                  <td>{manual.model || 'Sin especificar'}</td>
                  <td>{manualPartNumber(manual)}</td>
                  <td>
                    <button
                      className="library-select"
                      aria-label={selectLabel + ' ' + manual.title}
                      onClick={() => onSelect(manual.id)}
                    >
                      {selectLabel}
                      <ArrowUpRight size={14} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Pagination
        total={filtered.length}
        page={page}
        pageSize={state.pageSize}
        onPage={(page) => onState({ ...state, page })}
        onSize={(pageSize) => onState({ ...state, pageSize, page: 0 })}
        label="manuales"
        busy={loading}
      />
    </section>
  );
}
