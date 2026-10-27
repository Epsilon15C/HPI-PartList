begin;
alter table public.quotation_lists add column ot text not null default '';

-- Reuse the existing transactional save, including its lease/revision checks.
-- Keep the old signature internal so there is only one public save endpoint.
alter function public.save_quotation_list(uuid,uuid,uuid,bigint,text,text,text,jsonb) set schema private;
revoke all on function private.save_quotation_list(uuid,uuid,uuid,bigint,text,text,text,jsonb)
  from public,anon,authenticated;

create function public.save_quotation_list(p_list uuid,p_session uuid,p_token uuid,
  p_revision bigint,p_title text,p_reference text,p_notes text,p_items jsonb,p_ot text default null)
returns bigint language plpgsql security definer set search_path = '' as $$
declare result bigint;
begin
  result := private.save_quotation_list(p_list,p_session,p_token,p_revision,p_title,p_reference,p_notes,p_items);
  -- Older callers that omit OT preserve the stored value; an empty string clears it.
  update public.quotation_lists set ot=coalesce(p_ot,ot) where id=p_list;
  return result;
end;
$$;
revoke all on function public.save_quotation_list(uuid,uuid,uuid,bigint,text,text,text,jsonb,text)
  from public,anon,authenticated;
grant execute on function public.save_quotation_list(uuid,uuid,uuid,bigint,text,text,text,jsonb,text)
  to authenticated;
commit;
