import type { Section } from '../types';
import SearchSelect from '../../../shared/components/SearchSelect';

export default function SectionFilters({
  sections,
  group,
  section,
  onGroup,
  onSection,
  loading,
}: {
  sections: Section[];
  group: string;
  section: string;
  onGroup: (id: string) => void;
  onSection: (id: string) => void;
  loading: boolean;
}) {
  const groups = sections.filter((item) => item.kind === 'group');
  const subgroups = sections.filter(
    (item) => item.kind === 'subgroup' && (!group || item.parent_id === group),
  );
  const names = new Map(groups.map((item) => [item.id, item.title]));
  return (
    <div className="section-filters">
      {groups.length > 0 && (
        <SearchSelect
          label="Grupo principal"
          value={group}
          disabled={loading}
          onChange={onGroup}
          options={[
            { value: '', label: 'Todos los grupos' },
            ...groups.map((item) => ({
              value: item.id,
              label: item.title,
              detail:
                sections.filter((child) => child.kind === 'subgroup' && child.parent_id === item.id)
                  .length + ' subgrupos',
            })),
          ]}
        />
      )}
      <SearchSelect
        label="Subgrupo"
        value={section}
        disabled={loading}
        onChange={onSection}
        options={[
          { value: '', label: 'Todos los subgrupos' },
          ...subgroups.map((item) => {
            const pages = item.pdf_pages?.length ? 'PDF ' + item.pdf_pages.join(', ') : '';
            return {
              value: item.id,
              label: item.title,
              detail: [!group && item.parent_id ? names.get(item.parent_id) : '', pages]
                .filter(Boolean)
                .join(' · '),
            };
          }),
        ]}
      />
    </div>
  );
}
