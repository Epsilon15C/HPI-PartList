import { useQueryClient } from '@tanstack/react-query';
import type { Quote, QuoteItem, Lease } from '../types';
import type { QuoteDraft } from './useQuoteDraft';
import type { DialogRequest } from '../../../shared/components/ActionDialog';
import * as quoteApi from '../api';
import { exportQuote } from '../export';
type Options = {
  draft: QuoteDraft;
  closeEditor: () => Promise<boolean>;
  ask: (request: DialogRequest) => Promise<string>;
  showReview: (id?: string) => void;
  setNotice: (value: string) => void;
  onCreated: (quote: Quote) => void;
  onDuplicated: () => void;
  onReviewMissing: (snapshot: { quote: Quote; items: QuoteItem[] }, id: string) => void;
};
export function useQuoteCommands({
  draft,
  closeEditor,
  ask,
  showReview,
  setNotice,
  onCreated,
  onDuplicated,
  onReviewMissing,
}: Options) {
  const client = useQueryClient();
  const { editor, leaseRef, flushSave } = draft;
  async function create(title: string) {
    if (editor && !(await closeEditor())) return;
    const id = crypto.randomUUID();
    await quoteApi.rpc('create_quotation_list', { p_id: id, p_title: title });
    const fresh = await quoteApi.lists();
    const quote = fresh.find((q) => q.id === id)!;
    onCreated(quote);
    await client.invalidateQueries({ queryKey: ['lists'] });
  }
  async function exportSaved(quote: Quote) {
    const current = leaseRef.current;
    if (current?.quote.id === quote.id && !(await flushSave())) return;
    const snapshot = await quoteApi.rpc<{ quote: Quote; items: QuoteItem[] }>(
      'export_quotation_list',
      { p_list: quote.id },
    );
    const missing = snapshot.items.filter((item) => !item.category);
    if (missing.length) {
      const choice = await ask({
        title: 'Hay repuestos sin categoría',
        description: (
          <p>
            {missing.length} ítem(s) no tienen categoría. Puedes revisarlos o exportar esta versión
            guardada de todos modos.
          </p>
        ),
        choices: [
          { id: 'cancel', label: 'Cancelar' },
          { id: 'review', label: 'Revisar categorías' },
          { id: 'export', label: 'Exportar de todos modos', primary: true },
        ],
      });
      if (choice === 'cancel') return;
      if (choice === 'review') {
        if (leaseRef.current?.quote.id === quote.id) showReview(missing[0].id);
        else onReviewMissing(snapshot, missing[0].id);
        return;
      }
    }
    await exportQuote(snapshot.quote, snapshot.items);
  }
  async function duplicate(quote: Quote) {
    if (editor && !(await closeEditor())) return;
    const entries = await quoteApi.items(quote.id),
      id = crypto.randomUUID();
    await quoteApi.rpc('create_quotation_list', { p_id: id, p_title: quote.title + ' — copia' });
    const lease = await quoteApi.rpc<Lease>('acquire_list_lease', { p_list: id, p_session: id });
    if (!lease.acquired) throw new Error('No se pudo abrir la copia');
    try {
      await quoteApi.rpc('save_quotation_list', {
        p_list: id,
        p_session: id,
        p_token: lease.token,
        p_revision: 0,
        p_title: quote.title + ' — copia',
        p_ot: quote.ot,
        p_reference: quote.reference,
        p_notes: quote.notes,
        p_items: entries.map((item) => ({ ...item, id: crypto.randomUUID() })),
      });
    } finally {
      await quoteApi.rpc('release_list_lease', { p_list: id, p_session: id, p_token: lease.token });
    }
    await client.invalidateQueries({ queryKey: ['lists'] });
    setNotice('Lista duplicada');
    onDuplicated();
  }

  return { create, duplicate, exportSaved };
}
