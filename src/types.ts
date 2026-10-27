export type Manual = { id: string; code: string; title: string; manufacturer: string; pdf_path: string; pdf_page_count: number };
export type Section = { id: string; manual_id: string; parent_id: string | null; title: string; kind: 'group'|'subgroup'; sort_order: number };
export type Part = { id: string; manual_id: string; section_id: string; position: string; part_number: string; description: string; quantity_text: string; quantity_numeric: string | null; unit: string; notes: string; pdf_page: number; printed_label: string; classification: string };
export type PartsPage = {data: Part[]; count: number};
export type Quote = { id: string; list_code: string; list_number: number; title: string; ot: string; reference: string; notes: string; revision: number; updated_at: string; created_by: string; updated_by: string };
export type ItemCategory = 'original'|'alternative'|'third_party'|'local_purchase'|'internal_work';
export type QuoteItem = { id: string; list_id?: string; occurrence_id: string; quantity: string | number; notes: string; category?: ItemCategory|null; part_number: string; description: string; unit: string; manual_title: string; pdf_page: number; sort_order?: number };
export type Lease = { acquired: boolean; token?: string; expires_at: string; revision?: number; editor?: string };
