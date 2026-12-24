-- La ruta · Acción Política Juvenil Tlalnepantla
-- Esquema, reglas de acceso, almacenamiento y tiempo real.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- perfiles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  role text not null default 'member' check (role in ('owner','coord','member')),
  status text not null default 'pending' check (status in ('pending','active','blocked')),
  tutorial_done boolean not null default false,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  last_seen timestamptz
);

create or replace function public.owner_email() returns text language sql immutable as $$ select '<correo de la persona dueña>'::text $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, role, status, approved_at)
  values (
    new.id, lower(new.email),
    coalesce(new.raw_user_meta_data->>'name',''),
    case when lower(new.email) = public.owner_email() then 'owner' else 'member' end,
    case when lower(new.email) = public.owner_email() then 'active' else 'pending' end,
    case when lower(new.email) = public.owner_email() then now() else null end
  ) on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.is_active() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active')
$$;
create or replace function public.is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and role = 'owner')
$$;
create or replace function public.can_edit() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and role in ('owner','coord'))
$$;

-- ---------------------------------------------------------------- eventos
create table if not exists public.events (
  id text primary key,
  position int not null default 0,
  kind text not null default 'evento',          -- evento | programa | proyecto
  title text not null,
  subtitle text not null default '',
  summary text not null default '',
  objective text not null default '',
  audience text not null default '',
  place text not null default '',
  host text not null default '',
  agenda jsonb not null default '[]'::jsonb,    -- [{t:"9:00 – 9:20", d:"..."}]
  pending jsonb not null default '[]'::jsonb,   -- ["..."]
  dates jsonb not null default '[]'::jsonb,     -- [{key,label,orig,cur,confirmed}]
  time_orig text,                               -- "09:00"
  time_cur text,
  status text not null default 'propuesta',
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles(id)
);

-- ---------------------------------------------------------------- documentos
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  slot uuid not null default gen_random_uuid(),   -- agrupa versiones del mismo documento
  event_id text references public.events(id) on delete set null,
  title text not null,
  kind text not null default 'otro' check (kind in ('formato','oficio','invitacion','convocatoria','plan','constancia','formulario','otro')),
  path text not null,
  file_name text not null,
  mime text not null default 'application/octet-stream',
  size bigint not null default 0,
  version int not null default 1,
  status text not null default 'pending' check (status in ('approved','pending','rejected','archived')),
  apply_dates boolean not null default true,
  uploaded_by uuid references public.profiles(id),
  note text not null default '',
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists documents_event_idx on public.documents(event_id);
create index if not exists documents_slot_idx on public.documents(slot);

-- ---------------------------------------------------------------- notas
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  event_id text references public.events(id) on delete cascade,
  document_id uuid references public.documents(id) on delete set null,
  author uuid not null references public.profiles(id) default auth.uid(),
  body text not null check (char_length(body) between 1 and 4000),
  status text not null default 'open' check (status in ('open','done')),
  created_at timestamptz not null default now(),
  resolved_by uuid references public.profiles(id),
  resolved_at timestamptz
);

-- ---------------------------------------------------------------- bitácora
create table if not exists public.activity (
  id bigint generated always as identity primary key,
  actor uuid references public.profiles(id) default auth.uid(),
  action text not null,
  target text not null default '',
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists activity_created_idx on public.activity(created_at desc);

-- ---------------------------------------------------------------- RLS
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.documents enable row level security;
alter table public.notes enable row level security;
alter table public.activity enable row level security;

drop policy if exists p_profiles_select on public.profiles;
create policy p_profiles_select on public.profiles for select
  using (id = auth.uid() or public.is_active());

-- cada quien solo puede tocar su nombre, tutorial y última visita (no rol ni estado)
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(auth.jwt()->>'role','') = 'service_role' then return new; end if;
  if not public.is_owner() then
    if new.role <> old.role or new.status <> old.status or new.email <> old.email or new.approved_at is distinct from old.approved_at then
      raise exception 'Solo la coordinación general puede cambiar permisos';
    end if;
  end if;
  if old.role = 'owner' and (new.role <> 'owner' or new.status <> 'active') then
    raise exception 'La cuenta principal no se puede degradar';
  end if;
  return new;
end $$;
drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
for each row execute function public.guard_profile_update();

drop policy if exists p_profiles_update on public.profiles;
create policy p_profiles_update on public.profiles for update
  using (id = auth.uid() or public.is_owner())
  with check (id = auth.uid() or public.is_owner());

drop policy if exists p_events_select on public.events;
create policy p_events_select on public.events for select using (public.is_active());
drop policy if exists p_events_update on public.events;
create policy p_events_update on public.events for update using (public.can_edit()) with check (public.can_edit());
drop policy if exists p_events_insert on public.events;
create policy p_events_insert on public.events for insert with check (public.is_owner());

drop policy if exists p_docs_select on public.documents;
create policy p_docs_select on public.documents for select using (
  public.is_active() and (status = 'approved' or uploaded_by = auth.uid() or public.is_owner())
);
drop policy if exists p_docs_insert on public.documents;
create policy p_docs_insert on public.documents for insert with check (
  public.is_active() and uploaded_by = auth.uid()
  and (status = 'pending' or public.is_owner())
);
drop policy if exists p_docs_update on public.documents;
create policy p_docs_update on public.documents for update using (public.is_owner()) with check (public.is_owner());
drop policy if exists p_docs_delete on public.documents;
create policy p_docs_delete on public.documents for delete using (
  public.is_owner() or (uploaded_by = auth.uid() and status = 'pending')
);

drop policy if exists p_notes_select on public.notes;
create policy p_notes_select on public.notes for select using (public.is_active());
drop policy if exists p_notes_insert on public.notes;
create policy p_notes_insert on public.notes for insert with check (public.is_active() and author = auth.uid());
drop policy if exists p_notes_update on public.notes;
create policy p_notes_update on public.notes for update using (public.can_edit() or author = auth.uid()) with check (public.can_edit() or author = auth.uid());
drop policy if exists p_notes_delete on public.notes;
create policy p_notes_delete on public.notes for delete using (public.is_owner() or author = auth.uid());

drop policy if exists p_activity_select on public.activity;
create policy p_activity_select on public.activity for select using (public.is_owner() or actor = auth.uid());
drop policy if exists p_activity_insert on public.activity;
create policy p_activity_insert on public.activity for insert with check (auth.uid() is not null and actor = auth.uid());

-- Toda edición de fechas, documentos, notas y permisos queda registrada aunque el navegador falle
create or replace function public.log_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare a text; t text; m jsonb := '{}'::jsonb;
begin
  if tg_table_name = 'events' then
    a := 'fecha_cambiada'; t := new.id; m := jsonb_build_object('dates', new.dates, 'time', new.time_cur);
    if new.dates = old.dates and new.time_cur is not distinct from old.time_cur then return new; end if;
  elsif tg_table_name = 'documents' then
    if tg_op = 'INSERT' then a := 'documento_subido'; else
      if new.status = old.status and new.apply_dates = old.apply_dates then return new; end if;
      a := 'documento_' || new.status;
    end if;
    t := new.title; m := jsonb_build_object('doc', new.id, 'event', new.event_id, 'version', new.version);
  elsif tg_table_name = 'notes' then
    a := case when tg_op = 'INSERT' then 'nota_creada' else 'nota_' || new.status end;
    t := left(new.body, 120); m := jsonb_build_object('event', new.event_id);
  elsif tg_table_name = 'profiles' then
    if new.status = old.status and new.role = old.role then return new; end if;
    a := 'usuario_' || new.status; t := new.email; m := jsonb_build_object('role', new.role);
  end if;
  insert into activity(actor, action, target, meta) values (auth.uid(), a, coalesce(t,''), m);
  return new;
end $$;

drop trigger if exists log_events on public.events;
create trigger log_events after update on public.events for each row execute function public.log_change();
drop trigger if exists log_documents on public.documents;
create trigger log_documents after insert or update on public.documents for each row execute function public.log_change();
drop trigger if exists log_notes on public.notes;
create trigger log_notes after insert or update on public.notes for each row execute function public.log_change();
drop trigger if exists log_profiles on public.profiles;
create trigger log_profiles after update on public.profiles for each row execute function public.log_change();

-- ---------------------------------------------------------------- almacenamiento privado
insert into storage.buckets (id, name, public, file_size_limit)
values ('documentos', 'documentos', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;

drop policy if exists s_docs_read on storage.objects;
create policy s_docs_read on storage.objects for select using (
  bucket_id = 'documentos' and public.is_active() and (
    public.is_owner()
    or exists (select 1 from public.documents d where d.path = storage.objects.name and (d.status = 'approved' or d.uploaded_by = auth.uid()))
  )
);
drop policy if exists s_docs_insert on storage.objects;
create policy s_docs_insert on storage.objects for insert with check (
  bucket_id = 'documentos' and public.is_active()
  and (public.is_owner() or (storage.foldername(name))[1] = 'usuarios' and (storage.foldername(name))[2] = auth.uid()::text)
);
drop policy if exists s_docs_delete on storage.objects;
create policy s_docs_delete on storage.objects for delete using (bucket_id = 'documentos' and public.is_owner());

-- ---------------------------------------------------------------- tiempo real
do $$ begin
  begin alter publication supabase_realtime add table public.events; exception when others then null; end;
  begin alter publication supabase_realtime add table public.documents; exception when others then null; end;
  begin alter publication supabase_realtime add table public.notes; exception when others then null; end;
  begin alter publication supabase_realtime add table public.activity; exception when others then null; end;
  begin alter publication supabase_realtime add table public.profiles; exception when others then null; end;
end $$;
