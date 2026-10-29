import type { ReactNode } from 'react';
import NotFoundPage from '../pages/NotFoundPage';
import { errorMessage } from '../../shared/utils/error-message';
type Props = {
  invalidRoute: boolean;
  missingManual: boolean;
  missingQuote: boolean;
  leaseError: string;
  quoteError: unknown;
  loading: boolean;
  onManuals: () => void;
  onLists: () => void;
  onView: () => void;
  onRetryEdit: () => void;
  onRetryLoad: () => void;
  children: ReactNode;
};
export default function RouteContent({
  invalidRoute,
  missingManual,
  missingQuote,
  leaseError,
  quoteError,
  loading,
  onManuals,
  onLists,
  onView,
  onRetryEdit,
  onRetryLoad,
  children,
}: Props) {
  if (invalidRoute) return <NotFoundPage />;
  if (missingManual)
    return (
      <section className="route-message">
        <h2>Manual no encontrado</h2>
        <p>El manual del enlace no está disponible.</p>
        <button onClick={onManuals}>Ir a manuales</button>
      </section>
    );
  if (missingQuote)
    return (
      <section className="route-message">
        <h2>Lista no encontrada</h2>
        <p>La lista fue eliminada o no está disponible para esta cuenta.</p>
        <button onClick={onLists}>Ir a listas de repuestos</button>
      </section>
    );
  if (leaseError)
    return (
      <section className="route-message">
        <h2>No se puede editar esta lista</h2>
        <p role="alert">{leaseError}</p>
        <button onClick={onView}>Ver lista</button>
        <button onClick={onRetryEdit}>Reintentar edición</button>
        <button onClick={onLists}>Volver a listas</button>
      </section>
    );
  if (quoteError)
    return (
      <section className="route-message">
        <h2>No se pudo cargar la lista</h2>
        <p role="alert">{errorMessage(quoteError)}</p>
        <button onClick={onRetryLoad}>Reintentar</button>
      </section>
    );
  if (loading)
    return (
      <section className="route-message" role="status">
        Cargando solicitud y validando el permiso de acceso…
      </section>
    );
  return children;
}
