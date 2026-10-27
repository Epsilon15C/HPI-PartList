-- Shared lists. All mutations go through RPC; the lock is server-enforced.
begin;
create table public.quotation_lists (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 200),
  reference text not null default '',
  notes text not null default '',
  created_by uuid not null references auth.users(id),
  updated_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revision bigint not null default 0
);
create table public.quotation_list_items (
  id uuid primary key,
  list_id uuid not null references public.quotation_lists(id) on delete cascade,
  occurrence_id uuid not null references public.part_occurrences(id),
  sort_order integer not null check (sort_order >= 0),
  quantity numeric not null check (quantity > 0 and quantity < 'Infinity'::numeric),
  notes text not null default '',
  part_number text not null,
  description text not null,
  unit text not null,
  manual_title text not null,
  pdf_page integer not null
);
create index quotation_items_list on public.quotation_list_items(list_id, sort_order);
create table public.list_edit_leases (
  list_id uuid primary key references public.quotation_lists(id) on delete cascade,
  user_id uuid not null references auth.users(id),
  session_id uuid not null,
  token uuid not null,
  expires_at timestamptz not null
);
-- Leases and tokens have no direct client access. Read status via RPC.
revoke all on public.quotation_lists, public.quotation_list_items, public.list_edit_leases
  from public, anon, authenticated;
grant select on public.quotation_lists, public.quotation_list_items to authenticated;
alter table public.quotation_lists enable row level security;
alter table public.quotation_list_items enable row level security;
alter table public.list_edit_leases enable row level security;
create policy enabled_read on public.quotation_lists for select to authenticated using (private.is_enabled());
create policy enabled_read on public.quotation_list_items for select to authenticated using (private.is_enabled());

create function private.require_enabled() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_enabled() then
    raise exception 'Usuario no habilitado' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_enabled() from public, anon, authenticated;

-- UUID is supplied by client so retrying a lost response does not duplicate a list.
create function public.create_quotation_list(p_id uuid, p_title text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_enabled();
  insert into public.quotation_lists(id, title, created_by, updated_by)
    values(p_id, p_title, auth.uid(), auth.uid()) on conflict(id) do nothing;
  return p_id;
end;
$$;

-- The parent list row is the common mutex for acquire, renew, release and save.
create function public.acquire_list_lease(p_list uuid, p_session uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare lease public.list_edit_leases; instant timestamptz;
begin
  perform private.require_enabled();
  if p_session is null then raise exception 'Sesión requerida'; end if;
  perform 1 from public.quotation_lists where id = p_list for update;
  if not found then raise exception 'Lista no encontrada'; end if;
  instant := clock_timestamp();
  select * into lease from public.list_edit_leases where list_id = p_list;
  if found and lease.expires_at > instant then
    if lease.user_id <> auth.uid() or lease.session_id <> p_session then
      return jsonb_build_object('acquired', false, 'editor',
        (select display_name from public.profiles where id = lease.user_id),
        'expires_at', lease.expires_at);
    end if;
    -- A retry in the same active editing session keeps its existing token.
    update public.list_edit_leases set expires_at = instant + interval '120 seconds'
      where list_id = p_list returning * into lease;
  else
    insert into public.list_edit_leases(list_id, user_id, session_id, token, expires_at)
      values(p_list, auth.uid(), p_session, gen_random_uuid(), instant + interval '120 seconds')
      on conflict(list_id) do update set user_id = excluded.user_id,
        session_id = excluded.session_id, token = excluded.token, expires_at = excluded.expires_at
      returning * into lease;
  end if;
  return jsonb_build_object('acquired', true, 'token', lease.token, 'expires_at', lease.expires_at,
    'revision', (select revision from public.quotation_lists where id = p_list));
end;
$$;

create function private.require_lease(p_list uuid, p_session uuid, p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_enabled();
  perform 1 from public.quotation_lists where id = p_list for update;
  if not found then raise exception 'Lista no encontrada'; end if;
  if not exists(select 1 from public.list_edit_leases where list_id = p_list
    and user_id = auth.uid() and session_id = p_session and token = p_token
    and expires_at > clock_timestamp()) then
    raise exception 'El permiso de edición venció o pertenece a otra sesión' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.require_lease(uuid, uuid, uuid) from public, anon, authenticated;

create function public.renew_list_lease(p_list uuid, p_session uuid, p_token uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare deadline timestamptz;
begin
  perform private.require_lease(p_list, p_session, p_token);
  deadline := clock_timestamp() + interval '120 seconds';
  update public.list_edit_leases set expires_at = deadline where list_id = p_list;
  return deadline;
end;
$$;

create function public.release_list_lease(p_list uuid, p_session uuid, p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_enabled();
  perform 1 from public.quotation_lists where id = p_list for update;
  delete from public.list_edit_leases where list_id = p_list and user_id = auth.uid()
    and session_id = p_session and token = p_token;
end;
$$;

-- Save an entire small list atomically. Revision protects against stale tabs.
-- Existing item snapshots are immutable; only new items copy from the catalog.
create function public.save_quotation_list(p_list uuid, p_session uuid, p_token uuid,
  p_revision bigint, p_title text, p_reference text, p_notes text, p_items jsonb) returns bigint
language plpgsql security definer set search_path = '' as $$
declare current_revision bigint; item jsonb; existing public.quotation_list_items;
  occurrence public.part_occurrences; counter integer := 0;
begin
  perform private.require_lease(p_list, p_session, p_token);
  select revision into current_revision from public.quotation_lists where id = p_list;
  if p_revision is null or current_revision <> p_revision then
    raise exception 'La lista cambió. Recarga antes de guardar' using errcode = '40001';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Los ítems deben ser una lista';
  end if;
  if (select count(*) from jsonb_array_elements(p_items)) <>
     (select count(distinct value->>'id') from jsonb_array_elements(p_items)) then
    raise exception 'IDs de ítem repetidos o ausentes';
  end if;
  for item in select value from jsonb_array_elements(p_items) loop
    select * into existing from public.quotation_list_items where id = (item->>'id')::uuid;
    if found then
      if existing.list_id <> p_list or existing.occurrence_id <> (item->>'occurrence_id')::uuid
        or item->>'occurrence_id' is null then
        raise exception 'Referencia de ítem inválida';
      end if;
      update public.quotation_list_items set quantity = (item->>'quantity')::numeric,
        notes = coalesce(item->>'notes', ''), sort_order = counter where id = existing.id;
    else
      select * into occurrence from public.part_occurrences where id = (item->>'occurrence_id')::uuid;
      if not found or occurrence.classification <> 'part' then
        raise exception 'El registro no es una pieza cotizable';
      end if;
      insert into public.quotation_list_items(id, list_id, occurrence_id, sort_order, quantity,
        notes, part_number, description, unit, manual_title, pdf_page)
        values((item->>'id')::uuid, p_list, occurrence.id, counter, (item->>'quantity')::numeric,
          coalesce(item->>'notes', ''), occurrence.part_number, occurrence.description, occurrence.unit,
          (select title from public.manuals where id = occurrence.manual_id), occurrence.pdf_page);
    end if;
    counter := counter + 1;
  end loop;
  delete from public.quotation_list_items where list_id = p_list and id not in
    (select (value->>'id')::uuid from jsonb_array_elements(p_items));
  update public.quotation_lists set title = p_title, reference = coalesce(p_reference, ''),
    notes = coalesce(p_notes, ''), revision = revision + 1, updated_at = clock_timestamp(), updated_by = auth.uid()
    where id = p_list returning revision into current_revision;
  return current_revision;
end;
$$;

create function public.delete_quotation_list(p_list uuid, p_session uuid, p_token uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_lease(p_list, p_session, p_token);
  delete from public.quotation_lists where id = p_list;
end;
$$;

revoke all on function public.create_quotation_list(uuid, text),
  public.acquire_list_lease(uuid, uuid), public.renew_list_lease(uuid, uuid, uuid),
  public.release_list_lease(uuid, uuid, uuid),
  public.save_quotation_list(uuid, uuid, uuid, bigint, text, text, text, jsonb),
  public.delete_quotation_list(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_quotation_list(uuid, text),
  public.acquire_list_lease(uuid, uuid), public.renew_list_lease(uuid, uuid, uuid),
  public.release_list_lease(uuid, uuid, uuid),
  public.save_quotation_list(uuid, uuid, uuid, bigint, text, text, text, jsonb),
  public.delete_quotation_list(uuid, uuid, uuid) to authenticated;
commit;
