import { useQuery } from '@tanstack/react-query';
import * as quoteApi from '../api';
import type { Quote, QuoteItem } from '../types';
export function useQuoteQueries(
  user: string,
  listSearch: string,
  route: { kind: string; code?: string },
) {
  const authorized = Boolean(user);
  const lists = useQuery({
    queryKey: ['lists', user],
    queryFn: quoteApi.lists,
    enabled: authorized,
    refetchInterval: 15000,
  });
  const listFilter = listSearch.trim().toLocaleLowerCase();
  const filteredLists = (lists.data || []).filter((quote) =>
    [quote.list_code, quote.title, quote.reference, quote.ot].some((value) =>
      (value || '').toLocaleLowerCase().includes(listFilter),
    ),
  );
  const routeSnapshot = useQuery({
    queryKey: ['quote-route', user, route.code],
    enabled: authorized && route.kind === 'quote',
    retry: 1,
    refetchInterval: 15000,
    queryFn: async () => {
      const quote = await quoteApi.quoteByCode(route.code!);
      return quote
        ? quoteApi.rpc<{ quote: Quote; items: QuoteItem[] }>('export_quotation_list', {
            p_list: quote.id,
          })
        : null;
    },
  });

  return { lists, filteredLists, routeSnapshot };
}
