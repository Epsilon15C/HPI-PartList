import { Fragment, useState } from 'react';
import { ArrowUpRight, Info, Plus, X } from 'lucide-react';
import type { Part, PartsPage, Section } from '../types';

const labels: Record<string, string> = {
  reference: 'Referencia',
  not_applicable: 'No aplica',
  missing_part_number: 'Sin N/P',
  not_sold_separately: 'No se vende por separado',
};

type Props = {
  page?: PartsPage;
  loading: boolean;
  sections: Section[];
  group?: string;
  quantities: Record<string, string>;
  canAdd: boolean;
  onQuantity: (id: string, value: string) => void;
  onAdd: (part: Part) => void;
  onPdf: (page: number) => void;
  addedQuantities?: Map<string, number>;
};

export default function CatalogTable({
  page,
  loading,
  sections,
  group = '',
  quantities,
  canAdd,
  onQuantity,
  onAdd,
  onPdf,
  addedQuantities,
}: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const sectionNames = new Map(sections.map((section) => [section.id, section.title]));
  const sectionById = new Map(sections.map((section) => [section.id, section]));
  const showGroup = !group && sections.some((section) => section.kind === 'group');
  const columnCount = showGroup ? 9 : 8;
  return (
    <div
      className="table-scroll"
      tabIndex={0}
      role="region"
      aria-label="Repuestos del manual; desplazamiento horizontal disponible"
    >
      <table className={'parts-table' + (showGroup ? ' with-groups' : '')}>
        <colgroup>
          <col className="col-position" />
          <col className="col-number" />
          <col />
          {showGroup && <col className="col-group" />}
          <col className="col-section" />
          <col className="col-manual-quantity" />
          <col className="col-pdf" />
          <col className="col-request" />
          <col className="col-add" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Pos.</th>
            <th scope="col">N/P</th>
            <th scope="col">Descripción</th>
            {showGroup && <th scope="col">Grupo principal</th>}
            <th scope="col">Subgrupo</th>
            <th scope="col">Cant. manual</th>
            <th scope="col">PDF</th>
            <th scope="col" className="request-cell">
              Solicitar
            </th>
            <th scope="col" className="add-cell">
              <span className="sr-only">Agregar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {loading ? (
            <tr>
              <td colSpan={columnCount}>Cargando repuestos…</td>
            </tr>
          ) : !page?.data.length ? (
            <tr>
              <td colSpan={columnCount}>No hay resultados para esta búsqueda.</td>
            </tr>
          ) : (
            page.data.map((part) => {
              const valid = part.classification === 'part';
              const subgroup = sectionNames.get(part.section_id) || '—';
              const partSection = sectionById.get(part.section_id);
              const mainGroup =
                partSection?.kind === 'group'
                  ? partSection
                  : sectionById.get(partSection?.parent_id || '');
              const groupTitle = mainGroup?.kind === 'group' ? mainGroup.title : undefined;
              const open = expanded === part.id;
              const detailId = 'part-details-' + part.id;
              return (
                <Fragment key={part.id}>
                  <tr className={'part-row' + (!valid ? ' informational' : '')}>
                    <td className="position">{part.position || '—'}</td>
                    <td>
                      <strong className="part-number">{part.part_number || 'Sin N/P'}</strong>
                      {Boolean(addedQuantities?.has(part.id)) && (
                        <span className="added-indicator">
                          En lista: {addedQuantities?.get(part.id)}
                        </span>
                      )}
                      {!valid && <span className="info-tag">{labels[part.classification]}</span>}
                    </td>
                    <td>
                      <div className="description-content">
                        <span className="cell-summary">{part.description}</span>
                        <button
                          className={'detail-button' + (part.notes ? ' has-notes' : '')}
                          aria-label={
                            'Ver detalle de ' +
                            (part.part_number || 'Sin N/P') +
                            ' posición ' +
                            part.position
                          }
                          title={part.notes ? 'Ver detalle y notas' : 'Ver información completa'}
                          aria-expanded={open}
                          aria-controls={detailId}
                          onClick={() => setExpanded(open ? null : part.id)}
                        >
                          {open ? <X size={14} /> : <Info size={14} />}
                        </button>
                      </div>
                    </td>
                    {showGroup && (
                      <td>
                        <span className="cell-summary group-text">{groupTitle || '—'}</span>
                      </td>
                    )}
                    <td>
                      <span className="cell-summary subgroup-text">{subgroup}</span>
                    </td>
                    <td>
                      <span className="quantity-manual">
                        {part.quantity_text || '—'} {part.unit}
                      </span>
                    </td>
                    <td>
                      <button
                        className="text-button pdf-link"
                        onClick={() => onPdf(part.pdf_page)}
                        aria-label={'PDF ' + part.pdf_page}
                      >
                        PDF {part.pdf_page}
                        <ArrowUpRight size={12} />
                      </button>
                    </td>
                    <td className="request-cell">
                      {valid && (
                        <input
                          className="quantity-input"
                          aria-label={
                            'Cantidad de ' + part.part_number + ' posición ' + part.position
                          }
                          type="number"
                          min="0.001"
                          step="any"
                          placeholder="Cant."
                          value={
                            quantities[part.id] ??
                            (Number(part.quantity_numeric) > 0 ? String(part.quantity_numeric) : '')
                          }
                          onChange={(event) => onQuantity(part.id, event.target.value)}
                        />
                      )}
                    </td>
                    <td className="add-cell">
                      {valid && (
                        <button
                          className="add-button"
                          disabled={!canAdd}
                          title={
                            canAdd ? 'Agregar a la lista' : 'Abre una lista en edición para agregar'
                          }
                          aria-label={'Agregar ' + part.part_number}
                          onClick={() => onAdd(part)}
                        >
                          <Plus size={17} />
                        </button>
                      )}
                    </td>
                  </tr>
                  {open && (
                    <tr className="part-detail-row" id={detailId}>
                      <td colSpan={columnCount}>
                        <dl className="part-details">
                          <div>
                            <dt>Descripción completa</dt>
                            <dd>{part.description}</dd>
                          </div>
                          {groupTitle && (
                            <div>
                              <dt>Grupo principal</dt>
                              <dd>{groupTitle}</dd>
                            </div>
                          )}
                          <div>
                            <dt>Subgrupo</dt>
                            <dd>{subgroup}</dd>
                          </div>
                          {part.notes && (
                            <div className="detail-notes">
                              <dt>Notas del manual</dt>
                              <dd>{part.notes}</dd>
                            </div>
                          )}
                          {!valid && (
                            <div>
                              <dt>Tipo de registro</dt>
                              <dd>{labels[part.classification]}</dd>
                            </div>
                          )}
                          <div>
                            <dt>Referencia de página</dt>
                            <dd>
                              PDF {part.pdf_page}
                              {part.printed_label ? ' · Página impresa ' + part.printed_label : ''}
                            </dd>
                          </div>
                        </dl>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
