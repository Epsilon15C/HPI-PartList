import { localMode, client, checked } from '../../lib/supabase';
import { local } from '../../lib/local-api';
import type { Quote, QuoteItem } from './types';
export async function lists(): Promise<Quote[]> {
  return localMode
    ? local('lists')
    : checked(
        await client()
          .from('quotation_lists')
          .select('*')
          .order('updated_at', { ascending: false }),
      ) || [];
}
export async function quoteByCode(code: string): Promise<Quote | null> {
  if (localMode) return local('quote?' + new URLSearchParams({ code }));
  return checked(
    await client().from('quotation_lists').select('*').eq('list_code', code).maybeSingle(),
  );
}
export async function items(id: string): Promise<QuoteItem[]> {
  return localMode
    ? local('items?list=' + id)
    : checked(
        await client()
          .from('quotation_list_items')
          .select('*')
          .eq('list_id', id)
          .order('sort_order'),
      ) || [];
}
export async function rpc<T>(name: string, params: Record<string, unknown>): Promise<T> {
  return localMode ? local('rpc/' + name, params) : checked(await client().rpc(name, params));
}
