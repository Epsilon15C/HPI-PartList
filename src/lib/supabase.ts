import { createClient } from '@supabase/supabase-js';
const project = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = project && key ? createClient(project, key) : null;
export const localMode = import.meta.env.DEV && !project;

export function client() {
  if (!supabase) throw new Error('Servicio no configurado');
  return supabase;
}
export function checked<T>({ data, error }: { data: T; error: { message: string } | null }) {
  if (error) throw new Error(error.message);
  return data;
}
