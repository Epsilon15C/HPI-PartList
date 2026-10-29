import { ClipboardList, Copy, FileSpreadsheet, Search, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import Pagination from '../../../shared/components/Pagination';
import { useLists } from '../lists-context';

export default function ListsPage() {
  const {
    lists,
    filteredLists,
    listSearch,
    setListSearch,
    listPagination,
    working,
    saving,
    execute,
    newList,
    openView,
    startEditing,
    duplicate,
    exportSaved,
    requestDelete,
  } = useLists();
  return (
    <section className="lists-panel">
      <header>
        <h2>Listas de repuestos</h2>
        <span>{lists.data?.length || 0} listas</span>
      </header>
      <div className="list-search">
        <label className="search-box">
          <Search size={18} />
          <input
            aria-label="Buscar lista"
            placeholder="Buscar por código, nombre, referencia u OT…"
            value={listSearch}
            onChange={(e) => setListSearch(e.target.value)}
          />
        </label>
      </div>
      {!lists.isPending && Boolean(lists.data?.length) && !filteredLists.length && (
        <p className="list-no-results">No hay listas que coincidan con la búsqueda.</p>
      )}
      {lists.isPending ? (
        <p>Cargando listas…</p>
      ) : !lists.data?.length ? (
        <div className="empty-state">
          <ClipboardList size={34} />
          <h3>Prepara tu primera solicitud</h3>
          <p>Crea una lista y agrega piezas desde los manuales.</p>
          <button className="primary" onClick={() => newList()}>
            Crear lista
          </button>
        </div>
      ) : (
        filteredLists.slice(listPagination.start, listPagination.end).map((quote) => (
          <article className="list-row" key={quote.id}>
            <div className="list-icon">
              <ClipboardList size={22} />
            </div>
            <div className="list-title">
              <h3>
                <Link className="list-code" to={'/listas/' + quote.list_code}>
                  {quote.list_code}
                </Link>{' '}
                — {quote.title}
              </h3>
              <dl className="list-metadata">
                <div>
                  <dt>OT</dt>
                  <dd>{quote.ot || 'Sin OT'}</dd>
                </div>
                <div>
                  <dt>Referencia / equipo</dt>
                  <dd>{quote.reference || 'Sin referencia'}</dd>
                </div>
              </dl>
              <p>Actualizada {new Date(quote.updated_at).toLocaleString('es-PE')}</p>
            </div>
            <div className="list-actions">
              <button
                disabled={working || saving}
                onClick={() => void execute(() => openView(quote))}
              >
                Ver
              </button>
              <button
                disabled={working || saving}
                onClick={() => void execute(() => startEditing(quote))}
              >
                Editar
              </button>
              <button
                disabled={working || saving}
                onClick={() => void execute(() => duplicate(quote))}
                aria-label={'Duplicar ' + quote.title}
              >
                <Copy size={16} />
              </button>
              <button
                disabled={working || saving}
                onClick={() => void execute(() => exportSaved(quote))}
                aria-label={'Exportar ' + quote.title}
              >
                <FileSpreadsheet size={16} />
              </button>
              <button
                className="delete-list-action"
                disabled={working || saving}
                onClick={() => requestDelete(quote)}
                aria-label={'Eliminar ' + quote.title}
                title="Eliminar lista"
              >
                <Trash2 size={16} />
              </button>
            </div>
          </article>
        ))
      )}
      {Boolean(lists.data?.length) && (
        <Pagination
          total={filteredLists.length}
          page={listPagination.page}
          pageSize={listPagination.pageSize}
          onPage={listPagination.setPage}
          onSize={listPagination.changeSize}
          label="listas"
        />
      )}
    </section>
  );
}
