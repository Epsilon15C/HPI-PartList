import { useState } from 'react';
import AddSubgroupDialog from '../../features/quotes/components/AddSubgroupDialog';
import type { ItemCategory } from '../../features/quotes/types';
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
    addSubgroup,
    execute,
  } = useQuoteEditor();
  const [bulkOpen, setBulkOpen] = useState(false);
  const [categoryChoices, setCategoryChoices] = useState<
    Record<string, Record<string, ItemCategory | null>>
  >({});
  const categories = categoryChoices[editor?.quote.id || ''] || {};
  const selectedSubgroup = sections.data?.find(
    (value) => value.id === section && value.kind === 'subgroup',
  );
  return (
    <>
      {bulkOpen && editor && activeManual && selectedSubgroup && (
        <AddSubgroupDialog
          manual={activeManual}
          section={selectedSubgroup}
          editor={editor}
          quantities={quantities}
          categories={categories}
          busy={working || saving}
          onCancel={() => setBulkOpen(false)}
          onConfirm={(entries, expected) => {
            addSubgroup(entries, expected);
            setBulkOpen(false);
          }}
        />
      )}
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
            {lastAddition.batchItems ? (
              <>
                Se agregaron {lastAddition.batchItems.length} piezas de{' '}
                <strong>{lastAddition.partNumber}</strong>
              </>
            ) : (
              <>
                {lastAddition.previousQuantity === null ? 'Se agregó' : 'Se sumó'}{' '}
                <strong>{lastAddition.partNumber}</strong> · Cantidad: {lastAddition.quantity}
              </>
            )}
          </span>
          <button disabled={working || saving || !editor.valid} onClick={undoAddition}>
            {lastAddition.batchItems ? 'Deshacer adición' : 'Deshacer'}
          </button>
          <button disabled={working} onClick={() => showReview(lastAddition.itemId)}>
            {lastAddition.batchItems ? 'Revisar lista' : 'Ver ítem agregado'}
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
          {editor && (
            <div className="subgroup-bulk-actions">
              <button
                disabled={!selectedSubgroup || !editor.valid || working || saving}
                title={
                  !selectedSubgroup
                    ? 'Selecciona un subgrupo concreto'
                    : 'Agregar todas las piezas nuevas del subgrupo'
                }
                onClick={() => setBulkOpen(true)}
              >
                Agregar repuestos del subgrupo
              </button>
            </div>
          )}
          <div className="table-caption">
            <span>
              {parts.data?.count?.toLocaleString('es-PE') || 0} registros
              {query ? ' encontrados' : ''}
            </span>
            <span>Cantidad del manual ≠ cantidad a solicitar</span>
          </div>
          <CatalogTable
            key={editor?.quote.id || 'browse'}
            showCategory={Boolean(editor)}
            group={group}
            page={parts.data}
            loading={parts.isPending}
            sections={sections.data || []}
            quantities={quantities}
            categories={categories}
            onCategory={(id, category) => {
              if (!editor) return;
              setCategoryChoices((current) => ({
                ...current,
                [editor.quote.id]: { ...current[editor.quote.id], [id]: category },
              }));
            }}
            canAdd={Boolean(editor?.valid) && !saving && !working}
            addedQuantities={addedQuantities}
            addedItems={editor?.items}
            onQuantity={(id, value) => setQuantity(id, value)}
            onAdd={(part, category) => void execute(() => addPart(part, category))}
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
