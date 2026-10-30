import { useState } from 'react';
import { Layers } from 'lucide-react';
import * as authApi from '../api';

type Props = {
  working: boolean;
  error: string;
  execute: (action: () => Promise<void>) => Promise<void>;
};
export default function LoginPage({ working, error, execute }: Props) {
  const [email, setEmail] = useState(''),
    [password, setPassword] = useState('');
  return (
    <main className="login">
      <div className="brand-mark">
        <Layers size={28} />
      </div>
      <small>BIBLIOTECA TÉCNICA</small>
      <h1>HPI PartList</h1>
      <p>
        Manuales conectados.
        <br />
        Repuestos listos para cotizar.
      </p>
      {authApi.supabase ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void execute(async () => {
              await authApi.signIn(email, password);
            });
          }}
        >
          <label>
            Correo
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label>
            Contraseña
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="primary" disabled={working}>
            Ingresar
          </button>
        </form>
      ) : (
        <p>La conexión de este entorno aún no está disponible.</p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
