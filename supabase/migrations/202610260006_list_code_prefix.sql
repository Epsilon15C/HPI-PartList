begin;
-- Correct the display prefix without changing UUIDs, numbers or the sequence.
alter table public.quotation_lists
  drop constraint quotation_list_code_unique,
  drop column list_code,
  add column list_code text generated always as
    ('LISREP'||lpad(list_number::text,greatest(4,length(list_number::text)),'0')) stored,
  add constraint quotation_list_code_unique unique(list_code);
commit;
