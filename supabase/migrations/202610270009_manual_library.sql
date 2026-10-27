begin;
alter table public.manuals
  add column manual_class text check(manual_class in ('Equipo','Componente')),
  add column equipment_type text,
  add column model text,
  add column part_number text,
  add column part_number_applicable boolean not null default true,
  add column document_code text,
  add column edition_revision text,
  add column search_aliases text[] not null default '{}';

-- Identification supplied by the user; no changes to IDs, source files or parts.
update public.manuals set manufacturer='BTI',manual_class='Equipo',equipment_type='Mining Scaler',
  model='VPS25',part_number=null,part_number_applicable=false,document_code=null,edition_revision=null,
  search_aliases=array['BTI','Scaler','VPS25'] where code='bti-vps-scaler';
update public.manuals set manufacturer='DANA SPICER',manual_class='Componente',equipment_type='Eje Transmisión',
  model='R32362-633',part_number='4266660',part_number_applicable=true,document_code=null,edition_revision=null,
  search_aliases=array['DANA','DANA-SPICER','DANASPICER','Dana Spicer Off-Highway'] where code='dana-r32362-633';
create index manuals_library_metadata on public.manuals(manufacturer,manual_class,equipment_type,model) where is_current;
commit;
