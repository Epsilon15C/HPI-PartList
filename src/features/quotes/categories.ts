import type { ItemCategory } from './types';
export const itemCategories: { value: ItemCategory; label: string; color: string }[] = [
  { value: 'original', label: 'ORIGINAL', color: 'FFEAFF00' },
  { value: 'alternative', label: 'ALTERNATIVO', color: 'FFC7F2A5' },
  { value: 'third_party', label: 'TRABAJO TERCERO', color: 'FFFF9400' },
  { value: 'local_purchase', label: 'COMPRA LOCAL', color: 'FF9EDFF5' },
  { value: 'internal_work', label: 'TRABAJO INTERNO', color: 'FFFF77D2' },
];
export function categoryDefinition(value?: ItemCategory | null) {
  return itemCategories.find((category) => category.value === value);
}
