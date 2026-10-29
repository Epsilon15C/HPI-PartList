import { supabase } from '../../lib/supabase';
export { supabase, localMode } from '../../lib/supabase';
export { localIdentity, selectLocalUser, localUsers } from '../../lib/local-api';
export async function signIn(email: string, password: string) {
  if (!supabase) throw new Error('Servicio no configurado');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}
export async function signOut() {
  if (!supabase) throw new Error('Servicio no configurado');
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
