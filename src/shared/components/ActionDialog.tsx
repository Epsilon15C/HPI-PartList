import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export type DialogChoice = { id: string; label: string; primary?: boolean; danger?: boolean };
export type DialogRequest = { title: string; description: ReactNode; choices: DialogChoice[] };

export default function ActionDialog({
  request,
  onChoose,
}: {
  request: DialogRequest;
  onChoose: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    element.querySelector<HTMLButtonElement>('[data-cancel]')?.focus();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="action-dialog"
      aria-labelledby="action-dialog-title"
      aria-describedby="action-dialog-description"
      onCancel={(event) => {
        event.preventDefault();
        onChoose('cancel');
      }}
    >
      <h2 id="action-dialog-title">{request.title}</h2>
      <div id="action-dialog-description">{request.description}</div>
      <div className="dialog-actions">
        {request.choices.map((choice) => (
          <button
            key={choice.id}
            data-cancel={choice.id === 'cancel' || undefined}
            className={choice.danger ? 'delete-confirm' : choice.primary ? 'primary' : ''}
            onClick={() => onChoose(choice.id)}
          >
            {choice.label}
          </button>
        ))}
      </div>
    </dialog>
  );
}
