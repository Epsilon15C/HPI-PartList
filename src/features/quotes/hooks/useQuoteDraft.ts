import { useRef, useState } from 'react';
import type { SetStateAction } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Editor } from '../types';
import * as quoteApi from '../api';
import { errorMessage as message } from '../../../shared/utils/error-message';

export function useQuoteDraft(
  user: string,
  setError: (value: string) => void,
  setNotice: (value: string) => void,
) {
  const client = useQueryClient();
  const [editor, setEditorState] = useState<Editor | null>(null),
    [dirty, setDirtyState] = useState(false),
    [saving, setSaving] = useState(false);
  const generation = useRef(0),
    saveInFlight = useRef(false),
    leaseRef = useRef<Editor | null>(null);
  const dirtyRef = useRef(dirty),
    savePromise = useRef<Promise<boolean> | null>(null);
  leaseRef.current = editor;
  dirtyRef.current = dirty;
  function setEditor(value: SetStateAction<Editor | null>) {
    const next = typeof value === 'function' ? value(leaseRef.current) : value;
    leaseRef.current = next;
    setEditorState(next);
  }
  function setDirty(value: boolean) {
    dirtyRef.current = value;
    setDirtyState(value);
  }
  function change(update: (current: Editor) => Editor) {
    generation.current++;
    setEditor((current) => (current ? update(current) : null));
    setDirty(true);
    setNotice('');
  }
  function save(): Promise<boolean> {
    if (savePromise.current) return savePromise.current;
    const current = leaseRef.current;
    if (!current || !current.valid) {
      setError('Necesitas un permiso de edición vigente para guardar.');
      return Promise.resolve(false);
    }
    if (
      !current.quote.title.trim() ||
      current.items.some((i) => !Number.isFinite(Number(i.quantity)) || Number(i.quantity) <= 0)
    ) {
      setError('Ingresa un título y cantidades mayores que cero.');
      return Promise.resolve(false);
    }
    saveInFlight.current = true;
    setSaving(true);
    setError('');
    const version = generation.current;
    const task = (async () => {
      try {
        const revision = await quoteApi.rpc<number>('save_quotation_list', {
          p_list: current.quote.id,
          p_session: current.session,
          p_token: current.token,
          p_revision: current.quote.revision,
          p_title: current.quote.title,
          p_ot: current.quote.ot,
          p_reference: current.quote.reference,
          p_notes: current.quote.notes,
          p_items: current.items,
        });
        setEditor((latest) =>
          latest?.token === current.token
            ? {
                ...latest,
                quote: { ...latest.quote, revision, updated_at: new Date().toISOString() },
              }
            : latest,
        );
        if (leaseRef.current?.token === current.token && generation.current === version) {
          setDirty(false);
          setNotice('Cambios guardados');
        }
        void client.invalidateQueries({ queryKey: ['lists'] });
        void client.invalidateQueries({ queryKey: ['quote-route', user, current.quote.list_code] });
        return true;
      } catch (e) {
        setFailedGeneration(version);
        setError('No se guardaron los cambios. ' + message(e));
        return false;
      } finally {
        saveInFlight.current = false;
        savePromise.current = null;
        setSaving(false);
      }
    })();
    savePromise.current = task;
    return task;
  }
  async function flushSave() {
    if (savePromise.current && !(await savePromise.current)) return false;
    for (let attempt = 0; dirtyRef.current && attempt < 5; attempt++) {
      if (!(await save())) return false;
    }
    if (dirtyRef.current) {
      setError('Hay cambios pendientes. Guarda de nuevo antes de continuar.');
      return false;
    }
    return true;
  }
  const [failedGeneration, setFailedGeneration] = useState<number | null>(null);

  return {
    editor,
    setEditor,
    dirty,
    setDirty,
    saving,
    leaseRef,
    dirtyRef,
    savePromise,
    saveInFlight,
    generation,
    failedGeneration,
    setFailedGeneration,
    change,
    save,
    flushSave,
  };
}
export type QuoteDraft = ReturnType<typeof useQuoteDraft>;
