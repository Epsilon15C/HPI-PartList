import { useContext } from 'react';
import type { Context } from 'react';
export function useRequiredContext<T>(context: Context<T | null>, name: string): T {
  const value = useContext(context);
  if (value === null) throw new Error('Falta el proveedor de ' + name);
  return value;
}
