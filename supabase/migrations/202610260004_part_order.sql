begin;
-- Build a natural text key so positions 2, 10, 35A and 35B follow the manual.
-- Length-prefixed digit runs avoid lexicographic 1,10,2 and fixed-width truncation.
create function private.natural_position_key(value text) returns text
language sql immutable set search_path = '' as $$
  select string_agg(case when token[1] ~ '^[0-9]+$' then
    lpad(length(coalesce(nullif(ltrim(token[1], '0'), ''), '0'))::text, 8, '0')
      || ':' || coalesce(nullif(ltrim(token[1], '0'), ''), '0')
    else lower(token[1]) end, '' order by ordinal)
  from regexp_matches(trim(value), '[0-9]+|[^0-9]+', 'g') with ordinality as parts(token, ordinal);
$$;
revoke all on function private.natural_position_key(text) from public, anon, authenticated;

alter table public.part_occurrences
  add column position_sort_key text collate "C"
    generated always as (private.natural_position_key(position)) stored,
  add column source_sort_order numeric
    generated always as (case when source_id ~ '^[0-9]+$' then source_id::numeric end) stored;

create index parts_manual_page_position on public.part_occurrences
  (manual_id, pdf_page, position_sort_key, source_sort_order, id);
create index parts_section_page_position on public.part_occurrences
  (section_id, pdf_page, position_sort_key, source_sort_order, id);
commit;
