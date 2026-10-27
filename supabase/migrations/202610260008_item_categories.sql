begin;
alter table public.quotation_list_items add column category text
  check(category in ('original','alternative','third_party','local_purchase','internal_work'));

create or replace function public.save_quotation_list(p_list uuid,p_session uuid,p_token uuid,
  p_revision bigint,p_title text,p_reference text,p_notes text,p_items jsonb,p_ot text default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare result bigint; item jsonb;
begin
  -- Existing implementation acquires the list mutex, validates its lease and
  -- revision, and saves all items. Any invalid category rolls everything back.
  result := private.save_quotation_list(p_list,p_session,p_token,p_revision,p_title,p_reference,p_notes,p_items);
  update public.quotation_lists set ot=coalesce(p_ot,ot) where id=p_list;
  for item in select value from jsonb_array_elements(p_items) loop
    if item ? 'category' then
      update public.quotation_list_items set category=nullif(item->>'category','')
        where list_id=p_list and id=(item->>'id')::uuid;
    end if;
  end loop;
  return result;
end;
$$;
revoke all on function public.save_quotation_list(uuid,uuid,uuid,bigint,text,text,text,jsonb,text)
  from public,anon,authenticated;
grant execute on function public.save_quotation_list(uuid,uuid,uuid,bigint,text,text,text,jsonb,text)
  to authenticated;
commit;
