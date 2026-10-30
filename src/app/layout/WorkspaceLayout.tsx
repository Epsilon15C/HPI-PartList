import type { ReactNode } from 'react';
import { BookOpen, ClipboardList, Layers, LogOut, Plus } from 'lucide-react';
import * as authApi from '../../features/auth/api';
type Props = {
  user: string;
  selectedNav: 'manuals' | 'lists';
  manualCount: number;
  listCount: number;
  working: boolean;
  saving: boolean;
  loadingEditor: boolean;
  breadcrumb: string;
  onNavigate: (target: 'manuals' | 'lists') => void;
  onLocalUserChange: (id: string) => void;
  onSignOut: () => void;
  onNewList: () => void;
  children: ReactNode;
};
export default function WorkspaceLayout({
  user,
  selectedNav,
  manualCount,
  listCount,
  working,
  saving,
  loadingEditor,
  breadcrumb,
  onNavigate,
  onLocalUserChange,
  onSignOut,
  onNewList,
  children,
}: Props) {
  return (
    <div className="app-shell">
      <aside className="rail">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            if (!working) onNavigate('manuals');
          }}
        >
          <div className="brand-mark">
            <Layers size={22} />
          </div>
          <span>
            <span className="brand-title">HPI PartList</span>
            <small>BIBLIOTECA TÉCNICA</small>
          </span>
        </a>
        <div className="rail-caption">ESPACIO DE TRABAJO</div>
        <nav>
          <button
            className={selectedNav === 'manuals' ? 'active' : ''}
            disabled={working}
            onClick={() => onNavigate('manuals')}
          >
            <BookOpen size={18} />
            Manuales<span>{manualCount}</span>
          </button>
          <button
            className={selectedNav === 'lists' ? 'active' : ''}
            disabled={working}
            onClick={() => onNavigate('lists')}
          >
            <ClipboardList size={18} />
            Listas de repuestos<span>{listCount}</span>
          </button>
        </nav>
        <div className="rail-footer">
          <div className="avatar">
            {authApi.localMode ? (user === authApi.localUsers[0].id ? 'A' : 'L') : 'U'}
          </div>
          <div>
            <strong>{authApi.localMode ? 'Usuario de prueba' : 'Cuenta de empresa'}</strong>
            <small>{authApi.localMode ? 'Entorno local' : 'Sesión iniciada'}</small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        {authApi.localMode && (
          <div className="local-banner">
            <span>
              <span className="dot" />
              Desarrollo local · Datos reales · Acceso de prueba
            </span>
            <label>
              Probar como{' '}
              <select
                aria-label="Usuario de prueba"
                value={user}
                disabled={saving || working || loadingEditor}
                onChange={(e) => onLocalUserChange(e.target.value)}
              >
                {authApi.localUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <header className="topbar">
          <span>Biblioteca / {breadcrumb}</span>
          <div className="top-actions">
            <button className="primary" disabled={working || saving} onClick={onNewList}>
              <Plus size={17} />
              Nueva lista
            </button>
            {!authApi.localMode && (
              <button onClick={onSignOut}>
                <LogOut size={15} />
                Salir
              </button>
            )}
          </div>
        </header>
        <div className="content">{children}</div>
        <footer className="workspace-footer">
          HPI PartList <span>La referencia original, siempre a mano.</span>
        </footer>
      </div>
    </div>
  );
}
