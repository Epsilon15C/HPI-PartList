begin;
-- Logical catalog page count remains complete; only the supplied PDF is partial.
alter table public.manuals add column pdf_available_page_count integer
  check(pdf_available_page_count > 0 and pdf_available_page_count <= pdf_page_count);
comment on column public.manuals.pdf_available_page_count is
  'Physical pages available in a prefix-only demo PDF; NULL means the complete PDF.';
commit;
