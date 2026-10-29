const sessions = new Map<string, string>();
export function editingSession(user: string) {
  const existing = sessions.get(user);
  if (existing) return existing;
  const key = 'partes.edit-session.' + user;
  const reload =
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)
      ?.type === 'reload';
  let previous: string | null = null;
  try {
    if (reload) previous = sessionStorage.getItem(key);
  } catch {
    /* Browser storage may be disabled. */
  }
  const id = previous && /^[0-9a-f-]{36}$/i.test(previous) ? previous : crypto.randomUUID();
  sessions.set(user, id);
  try {
    sessionStorage.setItem(key, id);
  } catch {
    /* Editing still works; reload may need lease expiry. */
  }
  return id;
}
