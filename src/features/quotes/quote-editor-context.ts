import { createContext } from 'react';

import type { PageControls } from '../../shared/pagination';
import { useRequiredContext } from '../../shared/hooks/useRequiredContext';
import type { Manual, Part } from '../manuals/types';
import type {
  Quote,
  QuoteItem,
  Editor,
  LastAddition,
  ItemCategory,
  BulkAdditionEntry,
} from './types';

export type QuoteEditorWorkspace = {
  editor: Editor | null;
  activeQuote?: Quote;
  displayedItems: QuoteItem[];
  lastAddition: LastAddition | null;
  working: boolean;
  saving: boolean;
  showReview: (itemId?: string) => void;
  undoAddition: () => void;
  quantities: Record<string, string>;
  setQuantity: (id: string, value: string) => void;
  addedQuantities: Map<string, number>;
  addPart: (part: Part, category?: ItemCategory | null) => Promise<void>;
  addSubgroup: (
    entries: BulkAdditionEntry[],
    expected: {
      listId: string;
      token: string;
      manual: Manual;
      sectionId: string;
      title: string;
    },
  ) => void;
  execute: (action: () => Promise<void>) => Promise<void>;
  activity: 'add' | 'review';
  itemPagination: PageControls;
  focusItemId: string | null;
  patchQuote: (patch: Partial<Quote>) => void;
  patchItem: (id: string, patch: Partial<QuoteItem>) => void;
  removeItem: (id: string) => void;
};
export const QuoteEditorContext = createContext<QuoteEditorWorkspace | null>(null);
export function useQuoteEditor() {
  return useRequiredContext(QuoteEditorContext, 'QuoteEditor');
}
