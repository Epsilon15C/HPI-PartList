import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase, localMode, localIdentity } from '../api';

export function useAuth(onSignedOut: () => void) {
  const client = useQueryClient();
  const [user, setUser] = useState(localMode ? localIdentity() : '');
  const reset = useRef(onSignedOut);
  reset.current = onSignedOut;
  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setUser(data.session?.user.id || '');
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user.id || '');
      if (!session) {
        reset.current();
        client.clear();
      }
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [client]);
  return { user, setUser, authorized: Boolean(user) };
}
