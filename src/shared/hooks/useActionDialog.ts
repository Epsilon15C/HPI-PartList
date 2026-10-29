import { useRef, useState } from 'react';
import type { DialogRequest } from '../components/ActionDialog';
export function useActionDialog() {
  const [dialog, setDialog] = useState<DialogRequest | null>(null);
  const pending = useRef<((choice: string) => void) | null>(null);
  function ask(request: DialogRequest): Promise<string> {
    return new Promise((resolve) => {
      pending.current = resolve;
      setDialog(request);
    });
  }
  function answer(choice: string) {
    const resolve = pending.current;
    pending.current = null;
    setDialog(null);
    resolve?.(choice);
  }
  return { dialog, ask, answer };
}
