export type Quote = {
  id: string;
  list_code: string;
  list_number: number;
  title: string;
  ot: string;
  reference: string;
  notes: string;
  revision: number;
  updated_at: string;
  created_by: string;
  updated_by: string;
};
export type ItemCategory =
  'original' | 'alternative' | 'third_party' | 'local_purchase' | 'internal_work';
export type QuoteItem = {
  id: string;
  list_id?: string;
  occurrence_id: string;
  quantity: string | number;
  notes: string;
  category?: ItemCategory | null;
  part_number: string;
  description: string;
  unit: string;
  manual_title: string;
  pdf_page: number;
  sort_order?: number;
};
export type Lease = {
  acquired: boolean;
  token?: string;
  expires_at: string;
  revision?: number;
  editor?: string;
};

export type Editor = {
  quote: Quote;
  items: QuoteItem[];
  session: string;
  token: string;
  valid: boolean;
};
export type BulkAdditionEntry = {
  part: import('../manuals/types').Part;
  quantity: number;
  category: ItemCategory | null;
};
export type LastAddition = {
  listId: string;
  itemId: string;
  partNumber: string;
  quantity: number;
  previousQuantity: string | number | null;
  afterQuantity: number;
  batchItems?: QuoteItem[];
};
