import { useEffect, useRef } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';

export default function DeleteListDialog({
  title,
  code,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  title: string;
  code: string;
  busy: boolean;
  error: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    cancel.current?.focus();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="delete-dialog"
      aria-labelledby="delete-list-title"
      aria-describedby="delete-list-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <div className="delete-dialog-icon">
        <AlertTriangle size={24} />
      </div>
      <h2 id="delete-list-title">¿Eliminar esta lista?</h2>
      <p id="delete-list-description">
        Se eliminará la lista{' '}
        <strong>
          “{code} - {title}”
        </strong>{' '}
        junto con todos sus repuestos agregados. Esta acción no se puede deshacer.
      </p>
      {error && (
        <p className="error delete-dialog-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button ref={cancel} disabled={busy} onClick={onCancel}>
          Cancelar
        </button>
        <button className="delete-confirm" disabled={busy} onClick={onConfirm}>
          <Trash2 size={16} />
          {busy ? 'Eliminando…' : 'Eliminar lista'}
        </button>
      </div>
    </dialog>
  );
}
