import { useEffect, useState } from 'react';
export function useDebouncedSearch(search: string) {
  const [query, setQuery] = useState(search.trim());
  useEffect(() => {
    const normalized = search.trim();
    if (normalized === query) return;
    const timer = setTimeout(() => setQuery(normalized), 300);
    return () => clearTimeout(timer);
  }, [search, query]);
  return query;
}
