import type { QuoteDraft } from './useQuoteDraft';
import type { DialogRequest } from '../../../shared/components/ActionDialog';
import * as quoteApi from '../api';
import { errorMessage as message } from '../../../shared/utils/error-message';
export function useQuoteExit(
  draft: QuoteDraft,
  ask: (request: DialogRequest) => Promise<string>,
  onClosed: () => void,
  setError: (value: string) => void,
) {
  const { leaseRef, dirtyRef, savePromise, flushSave, setEditor, setDirty } = draft;
  async function closeEditor() {
    if (savePromise.current) await savePromise.current;
    if (dirtyRef.current) {
      const choice = await ask({
        title: 'Hay cambios sin guardar',
        description: (
          <p>
            La lista <strong>{leaseRef.current?.quote.list_code}</strong> tiene cambios pendientes.
            Puedes guardarlos antes de salir o seguir editando.
          </p>
        ),
        choices: [
          { id: 'cancel', label: 'Seguir editando' },
          { id: 'discard', label: 'Descartar cambios', danger: true },
          { id: 'save', label: 'Guardar y salir', primary: true },
        ],
      });
      if (choice === 'cancel') return false;
      if (choice === 'save' && !(await flushSave())) return false;
    }
    const current = leaseRef.current;
    if (current) {
      try {
        await quoteApi.rpc('release_list_lease', {
          p_list: current.quote.id,
          p_session: current.session,
          p_token: current.token,
        });
      } catch (e) {
        setError('No se pudo terminar la edición. ' + message(e));
        return false;
      }
    }
    setEditor(null);
    setDirty(false);
    onClosed();
    return true;
  }

  return closeEditor;
}
