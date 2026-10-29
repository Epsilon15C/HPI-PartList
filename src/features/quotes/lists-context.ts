import { createContext } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import type { PageControls } from '../../shared/pagination';
import { useRequiredContext } from '../../shared/hooks/useRequiredContext';

import type { Quote } from './types';

export type ListsWorkspace = {
  lists: UseQueryResult<Quote[], Error>;
  filteredLists: Quote[];
  listSearch: string;
  setListSearch: (value: string) => void;
  listPagination: PageControls;
  working: boolean;
  saving: boolean;
  execute: (action: () => Promise<void>) => Promise<void>;
  newList: () => void;
  openView: (quote: Quote) => Promise<void>;
  startEditing: (quote: Quote) => Promise<void>;
  duplicate: (quote: Quote) => Promise<void>;
  exportSaved: (quote: Quote) => Promise<void>;
  requestDelete: (quote: Quote) => void;
};
export const ListsContext = createContext<ListsWorkspace | null>(null);
export function useLists() {
  return useRequiredContext(ListsContext, 'Lists');
}
