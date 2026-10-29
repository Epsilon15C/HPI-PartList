import { useState } from 'react';
import type { Manual, Part } from '../../manuals/types';
import type { LastAddition } from '../types';
import type { QuoteDraft } from './useQuoteDraft';
import type { DialogRequest } from '../../../shared/components/ActionDialog';
export function useQuoteItems(
  draft: QuoteDraft,
  activeManual: Manual | undefined,
  ask: (request: DialogRequest) => Promise<string>,
  showReview: (id?: string) => void,
  setError: (value: string) => void,
) {
  const { leaseRef, change } = draft;
  const [lastAddition, setLastAddition] = useState<LastAddition | null>(null);
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  async function addPart(part: Part) {
    const current = leaseRef.current;
    if (!current?.valid) {
      setError('Crea una lista o abre una existente para editar antes de agregar piezas.');
      return;
    }
    const original = Number(part.quantity_numeric);
    const quantity = Number(quantities[part.id] ?? (original > 0 ? String(original) : ''));
    if (!Number.isFinite(quantity) || quantity <= 0) {
      setError('Ingresa una cantidad solicitada mayor que cero.');
      return;
    }
    const duplicates = current.items.filter((item) => item.occurrence_id === part.id);
    let choice = 'separate';
    if (duplicates.length) {
      choice = await ask({
        title: 'Esta pieza ya está en la lista',
        description: (
          <>
            <p>
              <strong>{part.part_number}</strong> ya tiene {duplicates.length} línea(s) en esta
              lista.
            </p>
            <p>
              {duplicates.length === 1
                ? 'Si necesitas otra categoría, agrega una línea independiente. Al sumar se conserva la categoría de la línea existente.'
                : 'Hay varias líneas para esta pieza. Revisa la línea que deseas aumentar o agrega otra independiente.'}
            </p>
          </>
        ),
        choices: [
          { id: 'cancel', label: 'Cancelar' },
          ...(duplicates.length === 1
            ? [{ id: 'merge', label: 'Sumar cantidades', primary: true }]
            : [{ id: 'review', label: 'Revisar líneas' }]),
          { id: 'separate', label: 'Agregar otra línea', primary: duplicates.length !== 1 },
        ],
      });
      if (choice === 'cancel') return;
      if (choice === 'review') {
        showReview(duplicates[0].id);
        return;
      }
    }
    if (leaseRef.current?.token !== current.token || !leaseRef.current.valid) {
      setError('Se perdió el permiso de edición. No se agregó la pieza.');
      return;
    }
    const duplicate = choice === 'merge' ? duplicates[0] : undefined;
    const itemId = duplicate?.id || crypto.randomUUID();
    const afterQuantity = duplicate ? Number(duplicate.quantity) + quantity : quantity;
    change((value) => ({
      ...value,
      items: duplicate
        ? value.items.map((item) =>
            item.id === itemId ? { ...item, quantity: afterQuantity } : item,
          )
        : [
            ...value.items,
            {
              id: itemId,
              occurrence_id: part.id,
              quantity,
              category: null,
              notes: '',
              part_number: part.part_number,
              description: part.description,
              unit: part.unit,
              manual_title: activeManual!.title,
              pdf_page: part.pdf_page,
            },
          ],
    }));
    setLastAddition({
      listId: current.quote.id,
      itemId,
      partNumber: part.part_number,
      quantity,
      previousQuantity: duplicate?.quantity ?? null,
      afterQuantity,
    });
    setError('');
  }
  function undoAddition() {
    if (
      !lastAddition ||
      leaseRef.current?.quote.id !== lastAddition.listId ||
      !leaseRef.current.valid
    )
      return;
    const item = leaseRef.current.items.find((value) => value.id === lastAddition.itemId);
    if (!item) {
      setLastAddition(null);
      return;
    }
    if (
      lastAddition.previousQuantity !== null &&
      Number(item.quantity) !== lastAddition.afterQuantity
    ) {
      setError(
        'La cantidad cambió después de agregarla. Ajústala desde Revisar lista para conservar esos cambios.',
      );
      return;
    }
    change((current) => ({
      ...current,
      items:
        lastAddition.previousQuantity === null
          ? current.items.filter((value) => value.id !== lastAddition.itemId)
          : current.items.map((value) =>
              value.id === lastAddition.itemId
                ? { ...value, quantity: lastAddition.previousQuantity! }
                : value,
            ),
    }));
    setLastAddition(null);
  }

  return { lastAddition, setLastAddition, quantities, setQuantities, addPart, undoAddition };
}
