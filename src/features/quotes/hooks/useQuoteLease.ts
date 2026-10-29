import { useEffect, useRef, useState } from 'react';
import type { Quote, Lease } from '../types';
import type { QuoteDraft } from './useQuoteDraft';
import { editingSession } from '../editing-session';
import * as quoteApi from '../api';
import type { QuoteItem } from '../types';
import { errorMessage as message } from '../../../shared/utils/error-message';

type RequestedRoute = { kind: string; code?: string; editable?: boolean };
export function useQuoteLease(
  user: string,
  route: RequestedRoute,
  quote: Quote | undefined,
  draft: QuoteDraft,
  afterAcquire: () => void,
  setError: (value: string) => void,
) {
  const { editor, setEditor, leaseRef, setDirty, setFailedGeneration } = draft;
  const authorized = Boolean(user);
  const requestedRef = useRef(route);
  requestedRef.current = route;
  const onAcquired = useRef(afterAcquire);
  onAcquired.current = afterAcquire;
  const [routeLeaseError, setRouteLeaseError] = useState('');
  const [loadingEditor, setLoadingEditor] = useState(false);
  const [leaseAttempt, setLeaseAttempt] = useState(0);
  const acquireQueue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => {
    if (!editor?.token) return;
    const { quote, session, token } = editor;
    const interval = setInterval(() => {
      void quoteApi
        .rpc('renew_list_lease', { p_list: quote.id, p_session: session, p_token: token })
        .catch((e) => {
          setEditor((current) =>
            current?.token === token ? { ...current, valid: false } : current,
          );
          setError('Se perdió el permiso de edición. El borrador sigue en pantalla. ' + message(e));
        });
    }, 30000);
    return () => clearInterval(interval);
  }, [editor?.token]);
  useEffect(() => {
    setRouteLeaseError('');
    if (
      !authorized ||
      route.kind !== 'quote' ||
      !route.editable ||
      !quote ||
      leaseRef.current?.quote.list_code === route.code
    ) {
      setLoadingEditor(false);
      return;
    }
    let cancelled = false;
    const session = editingSession(user);
    setLoadingEditor(true);
    const task = acquireQueue.current
      .catch(() => {})
      .then(async () => {
        if (cancelled) return;
        let lease: Lease | undefined,
          installed = false;
        try {
          lease = await quoteApi.rpc<Lease>('acquire_list_lease', {
            p_list: quote.id,
            p_session: session,
          });
          if (!lease.acquired) {
            if (!cancelled)
              setRouteLeaseError(
                `${lease.editor || 'Otra persona'} está editando esta lista. Puedes consultarla mientras tanto.`,
              );
            return;
          }
          const snapshot = await quoteApi.rpc<{ quote: Quote; items: QuoteItem[] }>(
            'export_quotation_list',
            { p_list: quote.id },
          );
          if (
            cancelled ||
            requestedRef.current.code !== quote.list_code ||
            !requestedRef.current.editable
          )
            return;
          setEditor({
            quote: snapshot.quote,
            items: snapshot.items,
            session,
            token: lease.token!,
            valid: true,
          });
          installed = true;
          setDirty(false);
          setFailedGeneration(null);
          onAcquired.current();
        } catch (error) {
          if (!cancelled) setRouteLeaseError(message(error));
        } finally {
          if (lease?.acquired && !installed)
            await quoteApi
              .rpc('release_list_lease', {
                p_list: quote.id,
                p_session: session,
                p_token: lease.token,
              })
              .catch(() => {});
          if (!cancelled) setLoadingEditor(false);
        }
      });
    acquireQueue.current = task;
    return () => {
      cancelled = true;
    };
  }, [authorized, user, route.code, Boolean(route.editable), quote?.id, leaseAttempt]);

  return {
    routeLeaseError,
    setRouteLeaseError,
    loadingEditor,
    retryLease: () => setLeaseAttempt((attempt) => attempt + 1),
  };
}
