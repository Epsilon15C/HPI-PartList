import { localMode } from './supabase';
export const localUsers = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Ana · pruebas' },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Luis · pruebas' },
];
let localUser = localUsers[0].id;
if (localMode) {
  try {
    const saved = sessionStorage.getItem('partes.local-user');
    if (localUsers.some((user) => user.id === saved)) localUser = saved!;
  } catch {
    /* Optional local development preference. */
  }
}
export function localIdentity() {
  return localUser;
}
export function selectLocalUser(id: string) {
  localUser = id;
  try {
    sessionStorage.setItem('partes.local-user', id);
  } catch {
    /* Optional local development preference. */
  }
}
export async function local<T>(path: string, params?: Record<string, unknown>): Promise<T> {
  const response = await fetch('/__local/' + path, {
    method: params ? 'POST' : 'GET',
    headers: {
      'X-Local-User': localUser,
      ...(params ? { 'Content-Type': 'application/json' } : {}),
    },
    body: params ? JSON.stringify(params) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación');
  return data;
}
