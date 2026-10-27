-- Initial catalog. Run as project owner on a Supabase project.
begin;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) > 0),
  enabled boolean not null default false
);

-- No public account creation or self-enablement. Provision profiles as owner.
create function private.is_enabled() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.profiles where id = auth.uid() and enabled);
$$;
revoke all on function private.is_enabled() from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.is_enabled() to authenticated;

create table public.manuals (
  id uuid primary key,
  code text not null,
  title text not null,
  manufacturer text not null,
  source_version text not null,
  database_sha256 text not null,
  pdf_sha256 text not null,
  pdf_page_count integer not null check (pdf_page_count > 0),
  pdf_path text not null unique,
  adapter_version text not null,
  is_current boolean not null default true,
  unique(code, source_version)
);
create unique index manuals_one_current_version on public.manuals(code) where is_current;

create table public.sections (
  id uuid primary key,
  manual_id uuid not null references public.manuals(id),
  parent_id uuid,
  kind text not null check (kind in ('group', 'subgroup')),
  title text not null,
  source_key text not null,
  sort_order integer not null,
  source_data jsonb not null,
  unique(manual_id, source_key),
  unique(id, manual_id),
  foreign key(parent_id, manual_id) references public.sections(id, manual_id),
  check (parent_id is distinct from id)
);
create index sections_parent_order on public.sections(manual_id, parent_id, sort_order);

create table public.section_pages (
  section_id uuid not null references public.sections(id),
  pdf_page integer not null check (pdf_page > 0),
  printed_label text,
  primary key(section_id, pdf_page)
);

create table public.part_occurrences (
  id uuid primary key,
  manual_id uuid not null references public.manuals(id),
  section_id uuid not null,
  source_id text not null,
  position text,
  part_number text not null,
  description text not null,
  quantity_text text,
  quantity_numeric numeric check (quantity_numeric >= 0 and quantity_numeric <> 'NaN'::numeric),
  unit text not null default '',
  notes text not null default '',
  pdf_page integer not null check (pdf_page > 0),
  printed_label text,
  classification text not null check (classification in
    ('part', 'reference', 'not_applicable', 'not_sold_separately', 'missing_part_number')),
  source_data jsonb not null,
  unique(manual_id, source_id),
  foreign key(section_id, manual_id) references public.sections(id, manual_id)
);
create index parts_in_section on public.part_occurrences(section_id, source_id);
create index parts_number on public.part_occurrences(lower(part_number));

create table public.manual_supplementary_data (
  id uuid primary key,
  manual_id uuid not null references public.manuals(id),
  source_table text not null,
  source_key text not null,
  source_data jsonb not null,
  unique(manual_id, source_table, source_key)
);

-- Explicitly remove Supabase default write grants. Catalog writes are owner-only.
revoke all on public.profiles, public.manuals, public.sections, public.section_pages,
  public.part_occurrences, public.manual_supplementary_data from public, anon, authenticated;
grant select on public.profiles, public.manuals, public.sections, public.section_pages,
  public.part_occurrences, public.manual_supplementary_data to authenticated;

alter table public.profiles enable row level security;
alter table public.manuals enable row level security;
alter table public.sections enable row level security;
alter table public.section_pages enable row level security;
alter table public.part_occurrences enable row level security;
alter table public.manual_supplementary_data enable row level security;
create policy enabled_read on public.profiles for select to authenticated using (private.is_enabled());
create policy enabled_read on public.manuals for select to authenticated using (private.is_enabled());
create policy enabled_read on public.sections for select to authenticated using (private.is_enabled());
create policy enabled_read on public.section_pages for select to authenticated using (private.is_enabled());
create policy enabled_read on public.part_occurrences for select to authenticated using (private.is_enabled());
create policy enabled_read on public.manual_supplementary_data for select to authenticated using (private.is_enabled());

insert into storage.buckets(id, name, public) values ('manuals', 'manuals', false)
  on conflict (id) do nothing;
create policy company_manuals_read on storage.objects for select to authenticated
  using (bucket_id = 'manuals' and private.is_enabled());
commit;
