import { localMode, client, checked } from '../../lib/supabase';
import { local } from '../../lib/local-api';
import type { Manual, Section, PartsPage } from './types';
export async function manuals(): Promise<Manual[]> {
  return localMode
    ? local('manuals')
    : checked(await client().from('manuals').select('*').eq('is_current', true).order('title')) ||
        [];
}
export async function sections(manual: string): Promise<Section[]> {
  if (localMode) return local('sections?manual=' + manual);
  const result: Section[] = [];
  for (let offset = 0; ; offset += 1000) {
    const data =
      checked(
        await client()
          .from('sections')
          .select('*,section_pages(pdf_page)')
          .eq('manual_id', manual)
          .order('sort_order')
          .order('id')
          .range(offset, offset + 999),
      ) || [];
    result.push(
      ...data.map((row) => ({
        ...row,
        pdf_pages: (row.section_pages as { pdf_page: number }[])
          .map((page) => page.pdf_page)
          .sort((a, b) => a - b),
      })),
    );
    if (data.length < 1000) return result;
  }
}
export async function parts(
  manual: string,
  section: string,
  q: string,
  page: number,
  pageSize = 10,
  group = '',
): Promise<PartsPage> {
  if (![10, 20, 40].includes(pageSize)) throw new Error('Tamaño de página inválido');
  if (localMode)
    return local(
      'parts?' +
        new URLSearchParams({
          manual,
          section,
          group,
          q,
          page: String(page),
          pageSize: String(pageSize),
        }),
    );
  let query = client()
    .from('part_occurrences')
    .select('*', { count: 'exact' })
    .eq('manual_id', manual);
  if (section) query = query.eq('section_id', section);
  const catalogSections = group || q ? await sections(manual) : [];
  if (group)
    query = query.in('section_id', [
      group,
      ...catalogSections.filter((item) => item.parent_id === group).map((item) => item.id),
    ]);
  if (q) {
    // Quote PostgREST filter values; SQL wildcard characters are treated literally.
    const pattern = '%' + q.replace(/[\\%_]/g, '\\$&') + '%';
    const quoted = '"' + pattern.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
    const subgroupIds = catalogSections.filter(
      (item) =>
        item.kind === 'subgroup' && item.title.toLocaleLowerCase().includes(q.toLocaleLowerCase()),
    );
    const subgroupFilter = subgroupIds.length
      ? `,section_id.in.(${subgroupIds.map((row) => row.id).join(',')})`
      : '';
    query = query.or(`part_number.ilike.${quoted},description.ilike.${quoted}${subgroupFilter}`);
  }
  const { data, error, count } = await query
    .order('pdf_page')
    .order('position_sort_key', { nullsFirst: false })
    .order('source_sort_order', { nullsFirst: false })
    .order('id')
    .range(page * pageSize, (page + 1) * pageSize - 1);
  if (error) throw new Error(error.message);
  return { data: data || [], count: count || 0 };
}
export async function pdfUrl(manual: Manual): Promise<string> {
  if (localMode) return '/__local/pdf/' + encodeURIComponent(manual.code);
  const { data, error } = await client()
    .storage.from('manuals')
    .createSignedUrl(manual.pdf_path, 3600);
  if (error) throw new Error(error.message);
  return data.signedUrl;
}

// Read every page of this exact subgroup, independently of UI search and pagination.
export async function subgroupParts(
  manual: string,
  section: string,
): Promise<import('./types').Part[]> {
  const result: import('./types').Part[] = [];
  for (let page = 0; ; page++) {
    const chunk = await parts(manual, section, '', page, 40);
    result.push(...chunk.data);
    if (result.length >= chunk.count) {
      if (new Set(result.map((part) => part.id)).size !== result.length) {
        throw new Error('El subgrupo cambió durante la consulta. Vuelve a abrir la operación.');
      }
      return result;
    }
    if (!chunk.data.length) throw new Error('No se pudo recuperar el subgrupo completo.');
  }
}
