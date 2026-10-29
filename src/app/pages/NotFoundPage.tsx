import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="route-message">
      <h2>Página no encontrada</h2>
      <p>El enlace no corresponde a una página de esta aplicación.</p>
      <Link className="route-link" to="/listas">
        Ir a listas de repuestos
      </Link>
      <Link className="route-link" to="/manuales">
        Ir a manuales
      </Link>
    </section>
  );
}
