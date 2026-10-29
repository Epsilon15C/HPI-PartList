import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { Manual } from '../types';
import ManualLibrary, { emptyLibrary } from './ManualLibrary';

export default function ManualPicker({
  manuals,
  loading,
  selectedId,
  onSelect,
  onClose,
}: {
  manuals: Manual[];
  loading: boolean;
  selectedId?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState({ ...emptyLibrary });
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    element.querySelector<HTMLInputElement>('input[type="search"]')?.focus();
    return () => element.close();
  }, []);
  return (
    <dialog
      className="manual-picker"
      ref={ref}
      aria-labelledby="manual-picker-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <header>
        <div>
          <h2 id="manual-picker-title">Seleccionar manual</h2>
          <p>Busca por marca, modelo o N/P. La lista activa se conserva al cambiar de manual.</p>
        </div>
        <button aria-label="Cerrar selector de manual" onClick={onClose}>
          <X size={18} />
        </button>
      </header>
      <ManualLibrary
        manuals={manuals}
        loading={loading}
        selectedId={selectedId}
        state={state}
        onState={setState}
        selectLabel="Seleccionar"
        onSelect={(id) => {
          onSelect(id);
          onClose();
        }}
      />
    </dialog>
  );
}
