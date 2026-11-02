import { useEffect, useRef, useState } from 'react';
import type { Manual, Part, Section } from '../../manuals/types';
import { subgroupParts } from '../../manuals/api';
import type { BulkAdditionEntry, Editor, ItemCategory as Category } from '../types';
import ItemCategory from './ItemCategory';
import { errorMessage } from '../../../shared/utils/error-message';

type Props = {
  manual: Manual;
  section: Section;
  editor: Editor;
  quantities: Record<string, string>;
  categories: Record<string, Category | null>;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (
    entries: BulkAdditionEntry[],
    expected: {
      listId: string;
      token: string;
      manual: Manual;
      sectionId: string;
      title: string;
    },
  ) => void;
};
export default function AddSubgroupDialog({
  manual,
  section,
  editor,
  quantities,
  categories,
  busy,
  onCancel,
  onConfirm,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Part[] | null>(null);
  const [error, setError] = useState('');
  const [amounts, setAmounts] = useState({ ...quantities });
  const [category, setCategory] = useState<Category | null>(null);
  const [identity] = useState({ listId: editor.quote.id, token: editor.token });
  useEffect(() => {
    const dialog = ref.current!;
    setRows(null);
    setError('');
    dialog.showModal();
    dialog.querySelector<HTMLButtonElement>('[data-cancel]')?.focus();
    let active = true;
    void subgroupParts(manual.id, section.id)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      });
    return () => {
      active = false;
      dialog.close();
    };
  }, [manual.id, section.id]);
  const existing = new Set(editor.items.map((item) => item.occurrence_id));
  const candidates = (rows || []).filter(
    (part) => part.classification === 'part' && !existing.has(part.id),
  );
  const skipped = (rows || []).filter(
    (part) => part.classification === 'part' && existing.has(part.id),
  ).length;
  const informational = (rows || []).filter((part) => part.classification !== 'part').length;
  const quantityText = (part: Part) =>
    amounts[part.id] ?? (Number(part.quantity_numeric) > 0 ? String(part.quantity_numeric) : '');
  const validQuantity = (part: Part) =>
    Number.isFinite(Number(quantityText(part))) && Number(quantityText(part)) > 0;
  const missing = candidates.filter((part) => !validQuantity(part)).length;
  const permitted =
    editor.valid && editor.quote.id === identity.listId && editor.token === identity.token;
  return (
    <dialog
      ref={ref}
      className="action-dialog bulk-subgroup-dialog"
      aria-labelledby="bulk-subgroup-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!rows || missing || busy || !permitted) return;
          try {
            onConfirm(
              candidates.map((part) => ({
                part,
                quantity: Number(quantityText(part)),
                category: categories[part.id] || category,
              })),
              { ...identity, manual, sectionId: section.id, title: section.title },
            );
          } catch (e) {
            setError(errorMessage(e));
          }
        }}
      >
        <h2 id="bulk-subgroup-title">Agregar repuestos del subgrupo</h2>
        <p className="bulk-subgroup-name">{section.title}</p>
        <p>
          Se incluye el subgrupo completo, no solo la página visible. La búsqueda general no limita
          esta operación.
        </p>
        {!rows && !error && <p role="status">Cargando subgrupo completo…</p>}
        {rows && (
          <>
            <dl className="bulk-subgroup-counts">
              <div>
                <dt>Se agregarán</dt>
                <dd>{candidates.length} piezas</dd>
              </div>
              <div>
                <dt>Ya presentes</dt>
                <dd>
                  {skipped} {skipped === 1 ? 'omitida' : 'omitidas'}
                </dd>
              </div>
              <div>
                <dt>Registros informativos</dt>
                <dd>
                  {informational} {informational === 1 ? 'omitido' : 'omitidos'}
                </dd>
              </div>
              <div>
                <dt>Pendientes de cantidad</dt>
                <dd>{missing}</dd>
              </div>
            </dl>
            <ItemCategory
              value={category}
              partNumber="nuevos repuestos"
              disabled={busy || !permitted}
              onChange={setCategory}
            />
            <p className="bulk-category-help">
              La categoría común se aplica a las piezas sin una categoría elegida. Se conservan tus
              selecciones por fila. Las piezas ya presentes no se modifican.
            </p>
            {missing > 0 && (
              <p role="status">
                Completa las {missing} cantidades pendientes para agregar el lote.
              </p>
            )}
            {candidates.length > 0 ? (
              <div
                className="bulk-subgroup-table"
                tabIndex={0}
                role="region"
                aria-label="Piezas nuevas del subgrupo"
              >
                <table>
                  <thead>
                    <tr>
                      <th>N/P</th>
                      <th>Descripción</th>
                      <th>Cantidad</th>
                      <th>Categoría</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.map((part) => (
                      <tr key={part.id}>
                        <td>
                          <strong>{part.part_number}</strong>
                        </td>
                        <td>{part.description}</td>
                        <td>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            required
                            aria-label={
                              'Cantidad del lote ' + part.part_number + ' posición ' + part.position
                            }
                            aria-invalid={!validQuantity(part)}
                            disabled={busy || !permitted}
                            value={quantityText(part)}
                            onChange={(event) =>
                              setAmounts((current) => ({
                                ...current,
                                [part.id]: event.target.value,
                              }))
                            }
                          />
                        </td>
                        <td>
                          <ItemCategory
                            value={categories[part.id] || category}
                            partNumber={part.part_number}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No hay piezas nuevas para agregar en este subgrupo.</p>
            )}
          </>
        )}
        {!permitted && (
          <p className="error" role="alert">
            Se perdió el permiso de edición. Cierra y vuelve a abrir la operación.
          </p>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" data-cancel onClick={onCancel}>
            Cancelar
          </button>
          <button
            type="submit"
            className="primary"
            disabled={!rows || !candidates.length || missing > 0 || busy || !permitted}
          >
            Agregar {candidates.length} piezas
          </button>
        </div>
      </form>
    </dialog>
  );
}
