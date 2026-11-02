import type { ItemCategory as Category } from '../types';

import { itemCategories as categories } from '../categories';

export default function ItemCategory({
  value,
  partNumber,
  disabled,
  mixed = false,
  onChange,
}: {
  value?: Category | null;
  partNumber: string;
  disabled?: boolean;
  mixed?: boolean;
  onChange?: (category: Category | null) => void;
}) {
  if (!onChange)
    return (
      <span className="category-badge" data-category={value || undefined}>
        {categories.find((category) => category.value === value)?.label || 'Sin categoría'}
      </span>
    );
  return (
    <label className="item-category-label">
      Categoría
      <select
        className="item-category-select"
        data-category={value || undefined}
        aria-label={'Categoría de ' + partNumber}
        disabled={disabled}
        value={mixed ? '__mixed__' : value || ''}
        onChange={(event) =>
          onChange(
            categories.find((category) => category.value === event.target.value)?.value || null,
          )
        }
      >
        {mixed && (
          <option value="__mixed__" disabled>
            Varias categorías
          </option>
        )}
        <option value="">Sin categoría</option>
        {categories.map((category) => (
          <option key={category.value} value={category.value}>
            {category.label}
          </option>
        ))}
      </select>
    </label>
  );
}
