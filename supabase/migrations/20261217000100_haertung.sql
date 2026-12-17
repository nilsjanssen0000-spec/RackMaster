-- Hilfsfunktionen der Zeilenrechte aus der öffentlichen API nehmen (Schema private wird nicht über REST veröffentlicht).
-- Die Richtlinien verweisen auf die Funktionen selbst und bleiben beim Verschieben gültig.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
alter function public.is_member(uuid) set schema private;
alter function public.can_edit(uuid) set schema private;
alter function public.is_admin(uuid) set schema private;

-- Mitgliederverwaltung: eine Richtlinie je Aktion statt „for all“ (keine doppelte Prüfung beim Lesen)
drop policy "Admins verwalten Mitglieder" on public.memberships;
drop policy "Austreten" on public.memberships;
create policy "Admins nehmen auf" on public.memberships for insert to authenticated with check ((select private.is_admin(organization_id)));
create policy "Admins ändern Rollen" on public.memberships for update to authenticated
  using ((select private.is_admin(organization_id))) with check ((select private.is_admin(organization_id)));
create policy "Admins entfernen oder selbst austreten" on public.memberships for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin(organization_id)));

-- Indizes für Fremdschlüssel
create index organizations_created_by_idx on public.organizations (created_by);
create index racks_updated_by_idx on public.racks (updated_by);
create index custom_hardware_updated_by_idx on public.custom_hardware (updated_by);
create index storage_items_updated_by_idx on public.storage_items (updated_by);
