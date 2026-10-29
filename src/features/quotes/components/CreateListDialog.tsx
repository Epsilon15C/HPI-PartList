type Props = {
  title: string;
  working: boolean;
  onTitle: (title: string) => void;
  onSubmit: () => void;
  onCancel: () => void;
};
export default function CreateListDialog({ title, working, onTitle, onSubmit, onCancel }: Props) {
  return (
    <div className="modal-backdrop">
      <form
        className="create-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Nueva lista"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        <small>NUEVA SOLICITUD</small>
        <h2>Crea tu lista de repuestos</h2>
        <p>
          El código LISREP se asignará automáticamente. Podrás agregar piezas de distintos manuales.
        </p>
        <label>
          Nombre de la lista
          <input
            autoFocus
            required
            maxLength={190}
            placeholder="Ej. Mantenimiento Scaler — Octubre"
            value={title}
            onChange={(e) => onTitle(e.target.value)}
          />
        </label>
        <div className="dialog-actions">
          <button type="button" disabled={working} onClick={onCancel}>
            Cancelar
          </button>
          <button className="primary" disabled={working || !title.trim()}>
            Crear lista
          </button>
        </div>
      </form>
    </div>
  );
}
