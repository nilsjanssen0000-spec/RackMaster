-- RackMASTER Backend, Schritt 1: Firmen (Mandanten), Mitgliedschaften, Schränke, eigene Komponenten, Lager, Änderungsprotokoll.
-- Jede Tabelle hat Row Level Security: Benutzer sehen nur Daten ihrer Firmen; Betrachter dürfen nur lesen.

create type public.member_role as enum ('admin', 'planer', 'viewer');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null default auth.uid()
);

create table public.memberships (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'planer',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

-- Schrank als JSON-Dokument (Struktur wie im Frontend, src/domain/types.ts), mit Versionsnummer gegen stilles Überschreiben
create table public.racks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid()
);
create index racks_org_idx on public.racks (organization_id);

create table public.custom_hardware (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid()
);
create index custom_hardware_org_idx on public.custom_hardware (organization_id);

create table public.storage_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null default auth.uid()
);
create index storage_items_org_idx on public.storage_items (organization_id);

create table public.audit_log (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  table_name text not null,
  row_id uuid not null,
  action text not null check (action in ('insert', 'update', 'delete')),
  actor uuid default auth.uid(),
  at timestamptz not null default now()
);
create index audit_log_org_idx on public.audit_log (organization_id, at desc);

-- Hilfsfunktionen für die Zeilenrechte (security definer, damit memberships selbst nicht rekursiv geprüft wird)
create function public.is_member(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.organization_id = org and m.user_id = (select auth.uid()))
$$;

create function public.can_edit(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.organization_id = org and m.user_id = (select auth.uid()) and m.role in ('admin', 'planer'))
$$;

create function public.is_admin(org uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.memberships m where m.organization_id = org and m.user_id = (select auth.uid()) and m.role = 'admin')
$$;

-- Firma anlegen: der Ersteller wird Administrator (in einem Schritt, sonst könnte er die neue Firma nicht sehen)
create function public.create_organization(org_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'nicht angemeldet' using errcode = '42501'; end if;
  insert into public.organizations (name, created_by) values (btrim(org_name), (select auth.uid())) returning id into new_id;
  insert into public.memberships (organization_id, user_id, role) values (new_id, (select auth.uid()), 'admin');
  return new_id;
end $$;

-- Versionsprüfung: ein Update muss die aktuelle Versionsnummer mitschicken, sonst Konflikt (Fehler 40001)
create function public.bump_version() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.version is distinct from old.version then
    raise exception 'Konflikt: Datensatz wurde inzwischen geändert (Version %)', old.version using errcode = '40001';
  end if;
  if new.organization_id is distinct from old.organization_id then
    raise exception 'Firma eines Datensatzes kann nicht geändert werden' using errcode = '42501';
  end if;
  new.version := old.version + 1;
  new.updated_at := now();
  new.updated_by := (select auth.uid());
  return new;
end $$;

create function public.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if tg_op = 'DELETE' then r := old; else r := new; end if;
  insert into public.audit_log (organization_id, table_name, row_id, action, actor)
  values (r.organization_id, tg_table_name, r.id, lower(tg_op), (select auth.uid()));
  return null;
end $$;

do $$
declare t text;
begin
  foreach t in array array['racks', 'custom_hardware', 'storage_items'] loop
    execute format('create trigger %I before update on public.%I for each row execute function public.bump_version()', t || '_version', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.write_audit()', t || '_audit', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "Mitglieder lesen" on public.%I for select to authenticated using ((select public.is_member(organization_id)))', t);
    execute format('create policy "Planer anlegen" on public.%I for insert to authenticated with check ((select public.can_edit(organization_id)))', t);
    execute format('create policy "Planer ändern" on public.%I for update to authenticated using ((select public.can_edit(organization_id))) with check ((select public.can_edit(organization_id)))', t);
    execute format('create policy "Planer löschen" on public.%I for delete to authenticated using ((select public.can_edit(organization_id)))', t);
  end loop;
end $$;

alter table public.organizations enable row level security;
create policy "Mitglieder lesen" on public.organizations for select to authenticated using ((select public.is_member(id)));
create policy "Admins ändern" on public.organizations for update to authenticated using ((select public.is_admin(id))) with check ((select public.is_admin(id)));
create policy "Admins löschen" on public.organizations for delete to authenticated using ((select public.is_admin(id)));
-- Anlegen nur über create_organization()

alter table public.memberships enable row level security;
create policy "Mitglieder sehen ihre Firma" on public.memberships for select to authenticated using ((select public.is_member(organization_id)));
create policy "Admins verwalten Mitglieder" on public.memberships for all to authenticated
  using ((select public.is_admin(organization_id))) with check ((select public.is_admin(organization_id)));
create policy "Austreten" on public.memberships for delete to authenticated using (user_id = (select auth.uid()));

alter table public.audit_log enable row level security;
create policy "Mitglieder lesen Protokoll" on public.audit_log for select to authenticated using ((select public.is_member(organization_id)));
-- Schreiben nur über den Trigger

-- Anonyme Zugriffe haben keinerlei Rechte; Hilfsfunktionen nur für angemeldete Benutzer
revoke all on all tables in schema public from anon;
revoke execute on function public.create_organization(text), public.is_member(uuid), public.can_edit(uuid), public.is_admin(uuid) from public, anon;
grant execute on function public.create_organization(text), public.is_member(uuid), public.can_edit(uuid), public.is_admin(uuid) to authenticated;
revoke execute on function public.bump_version(), public.write_audit() from public, anon, authenticated;
