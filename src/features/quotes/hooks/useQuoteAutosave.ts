import { useEffect } from 'react';
import type { QuoteDraft } from './useQuoteDraft';

export function useQuoteAutosave(draft: QuoteDraft, paused: boolean) {
  const { editor, dirty, saving, generation, failedGeneration, setFailedGeneration, save } = draft;
  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (dirty || saving) {
        event.preventDefault();
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty, saving]);
  useEffect(() => {
    if (!dirty || !editor?.valid || saving || paused || failedGeneration === generation.current)
      return;
    if (
      !editor.quote.title.trim() ||
      editor.items.some((i) => Number(i.quantity) <= 0 || !Number.isFinite(Number(i.quantity)))
    )
      return;
    const version = generation.current;
    const timer = setTimeout(() => {
      void save().then((ok) => {
        if (!ok) setFailedGeneration(version);
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [editor, dirty, saving, failedGeneration, paused]);
}
