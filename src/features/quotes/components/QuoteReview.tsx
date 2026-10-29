import { useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import type { Quote, QuoteItem } from '../types';
import ItemCategory from './ItemCategory';
import Pagination from '../../../shared/components/Pagination';

export default function QuoteReview({
  quote,
  items,
  editable,
  busy,
  page,
  pageSize,
  onPage,
  onSize,
  onQuote,
  onItem,
  onRemove,
  focusId,
}: {
  quote: Quote;
  items: QuoteItem[];
  editable: boolean;
  busy: boolean;
  page: number;
  pageSize: number;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
  onQuote: (patch: Partial<Quote>) => void;
  onItem: (id: string, patch: Partial<QuoteItem>) => void;
  onRemove: (id: string) => void;
  focusId: string | null;
}) {
  const table = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = table.current?.querySelector<HTMLTableRowElement>('[data-focused="true"]');
    row?.scrollIntoView({ block: 'nearest' });
    row?.focus({ preventScroll: true });
  }, [focusId, page]);
  const disabled = !editable || busy;
  return (
    <section className="quote-review" aria-label="Revisión de lista">
      <div className="review-fields">
        <label>
          Nombre de la lista
          <input
            maxLength={200}
            readOnly={!editable}
            disabled={busy}
            aria-invalid={!quote.title.trim()}
            value={quote.title}
            onChange={(event) => onQuote({ title: event.target.value })}
          />
        </label>
        <label>
          OT
          <input
            readOnly={!editable}
            disabled={busy}
            value={quote.ot}
            onChange={(event) => onQuote({ ot: event.target.value })}
          />
        </label>
        <label>
          Referencia / equipo
          <input
            readOnly={!editable}
            disabled={busy}
            value={quote.reference}
            onChange={(event) => onQuote({ reference: event.target.value })}
          />
        </label>
        <label className="review-observations">
          Observaciones
          <textarea
            rows={2}
            readOnly={!editable}
            disabled={busy}
            value={quote.notes}
            onChange={(event) => onQuote({ notes: event.target.value })}
          />
        </label>
      </div>
      <header className="review-heading">
        <h2>Repuestos de la lista</h2>
        <span>
          {items.length} ítems · {items.filter((item) => !item.category).length} sin categoría
        </span>
      </header>
      <div
        className="review-table-scroll"
        ref={table}
        tabIndex={0}
        role="region"
        aria-label="Ítems de la lista; desplazamiento horizontal disponible"
      >
        <table className="review-table">
          <colgroup>
            <col style={{ width: 50 }} />
            <col style={{ width: 150 }} />
            <col />
            <col style={{ width: 100 }} />
            <col style={{ width: 75 }} />
            <col style={{ width: 205 }} />
            <col style={{ width: 200 }} />
            <col style={{ width: 48 }} />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Ítem</th>
              <th scope="col">N/P</th>
              <th scope="col">Descripción</th>
              <th scope="col">Cantidad</th>
              <th scope="col">Unidad</th>
              <th scope="col">Categoría</th>
              <th scope="col">Observaciones</th>
              <th scope="col">
                <span className="sr-only">Quitar</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {!items.length ? (
              <tr>
                <td colSpan={8}>
                  <div className="empty-state">
                    <p>
                      La lista todavía no tiene repuestos. Usa “Agregar repuestos” para comenzar.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              items.slice(page * pageSize, (page + 1) * pageSize).map((item, index) => (
                <tr
                  key={item.id}
                  className="review-item"
                  data-category={item.category || undefined}
                  data-focused={item.id === focusId || undefined}
                  tabIndex={item.id === focusId ? -1 : undefined}
                >
                  <td className="position">{page * pageSize + index + 1}</td>
                  <td>
                    <strong className="part-number">{item.part_number}</strong>
                  </td>
                  <td>{item.description}</td>
                  <td>
                    {editable ? (
                      <input
                        aria-label={'Cantidad solicitada ' + item.part_number}
                        className="quantity-input"
                        type="number"
                        min="0.001"
                        step="any"
                        disabled={disabled}
                        aria-invalid={
                          !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0
                        }
                        value={item.quantity}
                        onChange={(event) => onItem(item.id, { quantity: event.target.value })}
                      />
                    ) : (
                      item.quantity
                    )}
                  </td>
                  <td>{item.unit || '—'}</td>
                  <td>
                    <ItemCategory
                      value={item.category}
                      partNumber={item.part_number}
                      disabled={disabled}
                      onChange={editable ? (category) => onItem(item.id, { category }) : undefined}
                    />
                  </td>
                  <td>
                    {editable ? (
                      <input
                        className="review-item-note"
                        aria-label={'Observación de ' + item.part_number}
                        placeholder="Observación del repuesto"
                        disabled={disabled}
                        value={item.notes}
                        onChange={(event) => onItem(item.id, { notes: event.target.value })}
                      />
                    ) : (
                      item.notes || '—'
                    )}
                  </td>
                  <td>
                    {editable && (
                      <button
                        disabled={disabled}
                        aria-label={'Quitar ' + item.part_number}
                        onClick={() => onRemove(item.id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <Pagination
        total={items.length}
        page={page}
        pageSize={pageSize}
        onPage={onPage}
        onSize={onSize}
        label="ítems"
      />
    </section>
  );
}
