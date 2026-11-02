import type { FullConfig } from '@playwright/test';

// Browser tests create and delete lists: require the loopback development adapter.
export default async function globalSetup(config: FullConfig) {
  const baseURL = config.projects[0]?.use.baseURL;
  if (!baseURL) throw new Error('Las pruebas requieren el servidor local de desarrollo.');
  const target = new URL(baseURL);
  if (target.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(target.hostname)) {
    throw new Error('Las pruebas de navegador solo pueden ejecutarse en localhost.');
  }
  const endpoint = new URL('/__local/manuals', target);
  const options = { redirect: 'error' as const, signal: AbortSignal.timeout(15_000) };
  const anonymous = await fetch(endpoint, options);
  if (anonymous.status !== 401) {
    throw new Error('No se detectó el adaptador local. Inicia npm run dev sin conexión a Supabase.');
  }
  const response = await fetch(endpoint, {
    ...options,
    signal: AbortSignal.timeout(15_000),
    headers: { 'X-Local-User': '10000000-0000-4000-8000-000000000001' },
  });
  if (!response.ok || !Array.isArray(await response.json())) {
    throw new Error('La base local no está lista. Genera el catálogo antes de ejecutar las pruebas.');
  }
}
