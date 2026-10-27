begin;
-- Keep UUID relationships unchanged; introduce one shared, non-reusable sequence.
lock table public.quotation_lists in access exclusive mode;
create sequence private.quotation_list_number_seq as bigint minvalue 1 start 1;
revoke all on sequence private.quotation_list_number_seq from public, anon, authenticated;
alter table public.quotation_lists add column list_number bigint;
with numbered as (
  select id, row_number() over(order by created_at, id) as number
  from public.quotation_lists
)
update public.quotation_lists q set list_number=n.number from numbered n where q.id=n.id;
select setval('private.quotation_list_number_seq'::regclass,
  coalesce((select max(list_number) from public.quotation_lists),1),
  exists(select 1 from public.quotation_lists));
alter table public.quotation_lists
  alter column list_number set default nextval('private.quotation_list_number_seq'::regclass),
  alter column list_number set not null,
  add constraint quotation_list_number_positive check(list_number>0),
  add constraint quotation_list_number_unique unique(list_number),
  add column list_code text generated always as
    ('LIS'||lpad(list_number::text,greatest(4,length(list_number::text)),'0')) stored,
  add constraint quotation_list_code_unique unique(list_code);
commit;
