begin;
-- One statement produces a consistent saved snapshot, even if another user
-- modifies the list during an export. Drafts are never included implicitly.
create function public.export_quotation_list(p_list uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare snapshot jsonb;
begin
  perform private.require_enabled();
  select jsonb_build_object('quote', to_jsonb(q), 'items', coalesce(
    (select jsonb_agg(to_jsonb(i) order by i.sort_order) from public.quotation_list_items i
      where i.list_id = q.id), '[]'::jsonb)) into snapshot
    from public.quotation_lists q where q.id = p_list;
  if snapshot is null then raise exception 'Lista no encontrada'; end if;
  return snapshot;
end;
$$;
revoke all on function public.export_quotation_list(uuid) from public, anon, authenticated;
grant execute on function public.export_quotation_list(uuid) to authenticated;
commit;
