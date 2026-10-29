import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Quote, Lease } from '../types';
import type { QuoteDraft } from './useQuoteDraft';
import * as quoteApi from '../api';
import { errorMessage as message } from '../../../shared/utils/error-message';
export function useQuoteDeletion(
  draft: QuoteDraft,
  onDeleted: (code: string) => void,
  setNotice: (value: string) => void,
) {
  const client = useQueryClient();
  const { leaseRef, setEditor, setDirty, setFailedGeneration, saveInFlight } = draft;
  const [deleteTarget, setDeleteTarget] = useState<Quote | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false),
    [deleteError, setDeleteError] = useState('');
  const deleting = useRef(false);
  function requestDelete(quote: Quote) {
    setDeleteError('');
    setDeleteTarget(quote);
  }
  async function confirmDelete() {
    if (!deleteTarget || deleting.current || saveInFlight.current) return;
    deleting.current = true;
    setDeleteBusy(true);
    setDeleteError('');
    const target = deleteTarget;
    const current = leaseRef.current;
    const own = current?.quote.id === target.id && current.valid;
    const session = own ? current.session : crypto.randomUUID();
    let token = own ? current.token : undefined;
    let acquired = false,
      deleted = false;
    try {
      if (!own) {
        const lease = await quoteApi.rpc<Lease>('acquire_list_lease', {
          p_list: target.id,
          p_session: session,
        });
        if (!lease.acquired)
          throw new Error(
            `${lease.editor || 'Otra persona'} está editando esta lista. Podrás eliminarla cuando termine de editar.`,
          );
        token = lease.token;
        acquired = true;
      }
      await quoteApi.rpc('delete_quotation_list', {
        p_list: target.id,
        p_session: session,
        p_token: token,
      });
      deleted = true;
      if (current?.quote.id === target.id) {
        setEditor(null);
        setDirty(false);
        setFailedGeneration(null);
      }
      onDeleted(target.list_code);
      void client.invalidateQueries({ queryKey: ['quote-route'] });
      client.setQueriesData<Quote[]>({ queryKey: ['lists'] }, (old) =>
        old?.filter((quote) => quote.id !== target.id),
      );
      void client.invalidateQueries({ queryKey: ['lists'] });
      if (!current || current.quote.id === target.id) setNotice('Lista eliminada');
      setDeleteTarget(null);
    } catch (e) {
      setDeleteError(message(e));
    } finally {
      if (acquired && !deleted)
        await quoteApi
          .rpc('release_list_lease', { p_list: target.id, p_session: session, p_token: token })
          .catch(() => {});
      deleting.current = false;
      setDeleteBusy(false);
    }
  }

  return {
    deleteTarget,
    setDeleteTarget,
    deleteBusy,
    deleteError,
    deleting,
    requestDelete,
    confirmDelete,
  };
}
