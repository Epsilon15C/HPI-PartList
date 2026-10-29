import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { useBlocker } from 'react-router-dom';
import { readRoute } from '../routing';
import type { Editor } from '../../features/quotes/types';
import { errorMessage as message } from '../../shared/utils/error-message';
export function useEditorNavigationGuard(
  leaseRef: RefObject<Editor | null>,
  closeEditor: () => Promise<boolean>,
  dialog: boolean,
  working: boolean,
  setWorking: (value: boolean) => void,
  setError: (value: string) => void,
) {
  const blocker = useBlocker(({ nextLocation }) => {
    const current = leaseRef.current;
    if (!current) return false;
    const next = readRoute(nextLocation.pathname);
    return !(next.kind === 'quote' && next.editable && next.code === current.quote.list_code);
  });
  const blockerRef = useRef(blocker),
    handlingBlock = useRef(false);
  blockerRef.current = blocker;
  useEffect(() => {
    if (blocker.state !== 'blocked') {
      handlingBlock.current = false;
      return;
    }
    if (handlingBlock.current || dialog || working) return;
    handlingBlock.current = true;
    setWorking(true);
    void (async () => {
      try {
        const allowed = await closeEditor();
        const latest = blockerRef.current;
        if (latest.state === 'blocked') {
          if (allowed) latest.proceed();
          else latest.reset();
        }
      } catch (error) {
        setError(message(error));
        if (blockerRef.current.state === 'blocked') blockerRef.current.reset();
      } finally {
        setWorking(false);
      }
    })();
  }, [blocker.state, dialog, working]);

  return blocker;
}
