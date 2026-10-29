import { ArrowUpRight, Check, Search, X } from 'lucide-react';
import CatalogTable from '../../features/manuals/components/CatalogTable';
import Pagination from '../../shared/components/Pagination';
import SectionFilters from '../../features/manuals/components/SectionFilters';
import PdfDemoNotice from '../../features/manuals/components/PdfDemoNotice';
import { manualPartNumber } from '../../features/manuals/components/ManualLibrary';
import { useCatalog } from '../../features/manuals/catalog-context';
import { useQuoteEditor } from '../../features/quotes/quote-editor-context';

export default function CatalogPage() {
  const {
    activeManual,
    sections,
    parts,
    openManualPicker,
    backToLibrary,
    group,
    setGroup,
    section,
    setSection,
    search,
    setSearch,
    query,
    openPdf,
    page,
    pageSize,
    setPage,
    setPageSize,
  } = useCatalog();
  const {
    editor,
    lastAddition,
    working,
    saving,
    showReview,
    undoAddition,
    quantities,
    setQuantity,
    addedQuantities,
    addPart,
    execute,
  } = useQuoteEditor();
  return (
    <>
      {editor && (
        <section className="selection-summary" aria-label="Resumen de selección">
          <div>
            <strong>{editor.items.length} ítems</strong>
            <span>
              {editor.items.filter((item) => !item.category).length} sin categoría · Ajusta
              cantidades, categorías y observaciones en Revisar lista.
            </span>
          </div>
          <button onClick={() => showReview()}>
            Revisar lista
            <ArrowUpRight size={15} />
          </button>
        </section>
      )}
      {lastAddition && editor?.quote.id === lastAddition.listId && (
        <div className="addition-notice" role="status">
          <Check size={18} />
          <span>
            {lastAddition.previousQuantity === null ? 'Se agregó' : 'Se sumó'}{' '}
            <strong>{lastAddition.partNumber}</strong> · Cantidad: {lastAddition.quantity}
          </span>
          <button disabled={working || saving || !editor.valid} onClick={undoAddition}>
            Deshacer
          </button>
          <button disabled={working} onClick={() => showReview(lastAddition.itemId)}>
            Ver ítem agregado
          </button>
        </div>
      )}
      <div className="manual-navigation">
        {!editor && <button onClick={backToLibrary}>← Volver a biblioteca</button>}
        <button onClick={openManualPicker}>
          {activeManual ? 'Cambiar manual' : 'Seleccionar manual'}
        </button>
      </div>
      {!activeManual && (
        <section className="route-message">
          <h2>Selecciona un manual para agregar repuestos</h2>
          <p>
            Busca por marca, tipo, modelo o número de parte. La lista activa se mantiene mientras
            eliges.
          </p>
          <button className="primary" onClick={openManualPicker}>
            Buscar manual
          </button>
        </section>
      )}

      {activeManual && (
        <section className="catalog-panel">
          <div className="catalog-heading">
            <div>
              <small>MANUAL SELECCIONADO</small>
              <h2>{activeManual.title}</h2>
              <dl className="manual-identification">
                <div>
                  <dt>Marca</dt>
                  <dd>{activeManual.manufacturer}</dd>
                </div>
                <div>
                  <dt>Clase</dt>
                  <dd>{activeManual.manual_class || 'Sin especificar'}</dd>
                </div>
                <div>
                  <dt>Tipo</dt>
                  <dd>{activeManual.equipment_type || 'Sin especificar'}</dd>
                </div>
                <div>
                  <dt>Modelo</dt>
                  <dd>{activeManual.model || 'Sin especificar'}</dd>
                </div>
                <div>
                  <dt>N/P</dt>
                  <dd>{manualPartNumber(activeManual)}</dd>
                </div>
                <div>
                  <dt>Documento</dt>
                  <dd>{activeManual.document_code || 'Sin código'}</dd>
                </div>
                <div>
                  <dt>Revisión</dt>
                  <dd>{activeManual.edition_revision || 'Sin revisión'}</dd>
                </div>
              </dl>
            </div>
            <button onClick={() => openPdf(activeManual, 1)}>
              Abrir manual
              <ArrowUpRight size={15} />
            </button>
          </div>
          <PdfDemoNotice manual={activeManual} />
          <div className="catalog-controls">
            <div className="catalog-search">
              <label htmlFor="catalog-part-search">Búsqueda general</label>
              <div className="search-box">
                <Search size={18} />
                <input
                  id="catalog-part-search"
                  placeholder="Buscar N/P, descripción o subgrupo…"
                  aria-label="Buscar repuesto"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                {search && (
                  <button onClick={() => setSearch('')} aria-label="Limpiar búsqueda">
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>
          <SectionFilters
            sections={sections.data || []}
            group={group}
            section={section}
            onGroup={setGroup}
            onSection={setSection}
            loading={sections.isPending}
          />
          <div className="table-caption">
            <span>
              {parts.data?.count?.toLocaleString('es-PE') || 0} registros
              {query ? ' encontrados' : ''}
            </span>
            <span>Cantidad del manual ≠ cantidad a solicitar</span>
          </div>
          <CatalogTable
            group={group}
            page={parts.data}
            loading={parts.isPending}
            sections={sections.data || []}
            quantities={quantities}
            canAdd={Boolean(editor?.valid) && !saving && !working}
            addedQuantities={addedQuantities}
            onQuantity={(id, value) => setQuantity(id, value)}
            onAdd={(part) => void execute(() => addPart(part))}
            onPdf={(page) => openPdf(activeManual, page)}
          />
          <Pagination
            total={parts.data?.count || 0}
            page={page}
            pageSize={pageSize}
            onPage={setPage}
            onSize={setPageSize}
            label="repuestos"
            busy={parts.isFetching}
          />
        </section>
      )}
    </>
  );
}
