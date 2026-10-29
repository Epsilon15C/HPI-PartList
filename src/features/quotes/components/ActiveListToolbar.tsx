import { FileSpreadsheet, Trash2 } from 'lucide-react';
import type { Quote, Editor } from '../types';
type Props = {
  quote: Quote;
  editor: Editor | null;
  saving: boolean;
  working: boolean;
  dirty: boolean;
  notice: string;
  activity: 'add' | 'review';
  onAdd: () => void;
  onReview: () => void;
  onSave: () => void;
  onExport: () => void;
  onFinish: () => void;
  onEdit: () => void;
  onClose: () => void;
  onDelete: () => void;
};
export default function ActiveListToolbar({
  quote,
  editor,
  saving,
  working,
  dirty,
  notice,
  activity,
  onAdd,
  onReview,
  onSave,
  onExport,
  onFinish,
  onEdit,
  onClose,
  onDelete,
}: Props) {
  return (
    <section className="active-list" aria-label="Lista activa">
      <div className="active-list-context">
        <div>
          <small>{editor ? 'EDITANDO LISTA' : 'CONSULTA DE LISTA'}</small>
          <h2>
            <span className="list-code">{quote.list_code}</span> — {quote.title}
          </h2>
          <p>
            OT: {quote.ot || 'Sin OT'} · Referencia / equipo: {quote.reference || 'Sin referencia'}
          </p>
        </div>
        <div className="save-status" role="status">
          <span className={'dot ' + (editor && !editor.valid ? 'warning' : '')} />
          {editor
            ? saving
              ? 'Guardando…'
              : !editor.valid
                ? 'Permiso de edición perdido'
                : dirty
                  ? 'Cambios pendientes'
                  : notice || 'Todos los cambios guardados'
            : 'Solo lectura'}
        </div>
      </div>
      <div className="active-list-controls">
        <nav className="activity-tabs" aria-label="Actividad de la lista">
          <button aria-pressed={activity === 'add'} disabled={!editor} onClick={onAdd}>
            Agregar repuestos
          </button>
          <button aria-pressed={activity === 'review'} onClick={onReview}>
            Revisar lista
          </button>
        </nav>
        <div className="active-list-actions">
          {editor ? (
            <>
              <button disabled={!editor.valid || saving || working || !dirty} onClick={onSave}>
                Guardar ahora
              </button>
              <button className="primary" disabled={!editor.valid || working} onClick={onExport}>
                <FileSpreadsheet size={16} />
                Guardar y exportar
              </button>
              <button disabled={working} onClick={onFinish}>
                Terminar edición
              </button>
            </>
          ) : (
            <>
              <button disabled={working} onClick={onEdit}>
                Editar lista
              </button>
              <button className="primary" disabled={working} onClick={onExport}>
                <FileSpreadsheet size={16} />
                Exportar Excel
              </button>
              <button onClick={onClose}>Cerrar consulta</button>
            </>
          )}
          {editor && (
            <button
              className="delete-list-action"
              disabled={!editor.valid || saving || working}
              onClick={onDelete}
              aria-label="Eliminar lista"
              title="Eliminar lista"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
