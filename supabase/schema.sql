-- A&A Fichas: esquema inicial para a futura versão online.
-- NÃO executar nesta fase local. Revisar e versionar antes de publicar.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, name)
);

create table if not exists public.characters (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  folder_id uuid references public.folders(id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  category text not null check (category in ('agent', 'threat')),
  role text not null default '',
  organization text not null default '',
  occupation text not null default '',
  tags text[] not null default '{}',
  sheet_data jsonb not null default '{}'::jsonb,
  cover_storage_path text,
  cover_position_x smallint not null default 50 check (cover_position_x between 0 and 100),
  cover_position_y smallint not null default 50 check (cover_position_y between 0 and 100),
  cover_zoom numeric(3,2) not null default 1.00 check (cover_zoom between 1.00 and 3.00),
  cover_shape text not null default 'square' check (cover_shape in ('square', 'circle')),
  archived boolean not null default false,
  sort_order bigint not null default 0,
  schema_version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists characters_owner_updated_idx on public.characters(owner_id, updated_at desc);
create index if not exists characters_owner_folder_idx on public.characters(owner_id, folder_id);
create index if not exists characters_tags_idx on public.characters using gin(tags);

-- Garante que uma ficha só seja associada a uma pasta do mesmo proprietário.
create or replace function public.validate_character_folder_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.folder_id is not null and not exists (
    select 1 from public.folders f
    where f.id = new.folder_id and f.owner_id = new.owner_id
  ) then
    raise exception 'A pasta precisa pertencer ao proprietário da ficha.';
  end if;
  return new;
end;
$$;

drop trigger if exists characters_folder_owner_check on public.characters;
create trigger characters_folder_owner_check
before insert or update of folder_id, owner_id on public.characters
for each row execute function public.validate_character_folder_owner();

create table if not exists public.character_shares (
  id uuid primary key default gen_random_uuid(),
  character_id uuid not null references public.characters(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  shared_with_user_id uuid not null references auth.users(id) on delete cascade,
  permission text not null check (permission in ('view', 'edit')),
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (character_id, shared_with_user_id)
);

create index if not exists character_shares_recipient_idx
  on public.character_shares(shared_with_user_id)
  where revoked_at is null;

-- Funções SECURITY DEFINER usadas pelas políticas RLS.
-- O search_path fixo evita resolução de objetos fora do schema esperado.
create or replace function public.can_view_character(target_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.characters c
    where c.id = target_character_id and c.owner_id = auth.uid()
  ) or exists (
    select 1 from public.character_shares s
    where s.character_id = target_character_id
      and s.shared_with_user_id = auth.uid()
      and s.revoked_at is null
  );
$$;

create or replace function public.can_edit_character(target_character_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.characters c
    where c.id = target_character_id and c.owner_id = auth.uid()
  ) or exists (
    select 1 from public.character_shares s
    where s.character_id = target_character_id
      and s.shared_with_user_id = auth.uid()
      and s.permission = 'edit'
      and s.revoked_at is null
  );
$$;

revoke all on function public.can_view_character(uuid) from public;
revoke all on function public.can_edit_character(uuid) from public;
grant execute on function public.can_view_character(uuid) to authenticated;
grant execute on function public.can_edit_character(uuid) to authenticated;

-- Impede que um usuário com permissão de edição transfira a propriedade da ficha.
create or replace function public.prevent_character_owner_change()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.owner_id <> old.owner_id then
    raise exception 'A propriedade da ficha não pode ser alterada por esta operação.';
  end if;
  return new;
end;
$$;

drop trigger if exists characters_owner_immutable on public.characters;
create trigger characters_owner_immutable
before update of owner_id on public.characters
for each row execute function public.prevent_character_owner_change();

alter table public.profiles enable row level security;
alter table public.folders enable row level security;
alter table public.characters enable row level security;
alter table public.character_shares enable row level security;

-- Perfis: usuário consulta e atualiza apenas o próprio perfil nesta etapa.
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
for select to authenticated using (id = auth.uid());
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
for insert to authenticated with check (id = auth.uid());
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Pastas são privadas ao proprietário. Fichas compartilhadas não concedem acesso à pasta.
drop policy if exists "folders_select_own" on public.folders;
create policy "folders_select_own" on public.folders
for select to authenticated using (owner_id = auth.uid());
drop policy if exists "folders_insert_own" on public.folders;
create policy "folders_insert_own" on public.folders
for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "folders_update_own" on public.folders;
create policy "folders_update_own" on public.folders
for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
drop policy if exists "folders_delete_own" on public.folders;
create policy "folders_delete_own" on public.folders
for delete to authenticated using (owner_id = auth.uid());

-- Proprietários e pessoas explicitamente autorizadas podem consultar a ficha.
drop policy if exists "characters_select_access" on public.characters;
create policy "characters_select_access" on public.characters
for select to authenticated using (public.can_view_character(id));
drop policy if exists "characters_insert_owner" on public.characters;
create policy "characters_insert_owner" on public.characters
for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "characters_update_access" on public.characters;
create policy "characters_update_access" on public.characters
for update to authenticated
using (public.can_edit_character(id))
with check (public.can_edit_character(id));
drop policy if exists "characters_delete_owner" on public.characters;
create policy "characters_delete_owner" on public.characters
for delete to authenticated using (owner_id = auth.uid());

-- Somente o proprietário gerencia os convites e pode revogar acessos.
drop policy if exists "shares_select_owner_or_recipient" on public.character_shares;
create policy "shares_select_owner_or_recipient" on public.character_shares
for select to authenticated
using (owner_id = auth.uid() or shared_with_user_id = auth.uid());
drop policy if exists "shares_insert_owner" on public.character_shares;
create policy "shares_insert_owner" on public.character_shares
for insert to authenticated
with check (
  owner_id = auth.uid()
  and exists (
    select 1 from public.characters c
    where c.id = character_id and c.owner_id = auth.uid()
  )
);
drop policy if exists "shares_update_owner" on public.character_shares;
create policy "shares_update_owner" on public.character_shares
for update to authenticated
using (owner_id = auth.uid())
with check (owner_id = auth.uid());
drop policy if exists "shares_delete_owner" on public.character_shares;
create policy "shares_delete_owner" on public.character_shares
for delete to authenticated using (owner_id = auth.uid());

-- Links públicos, convites por e-mail ainda não aceitos e acesso anônimo
-- devem ser implementados por Edge Functions com tokens aleatórios e expirados.
-- Não criar política anon para characters nem para character_shares.


-- Bucket privado para capas. O caminho esperado é: <owner_uuid>/<character_uuid>/<arquivo>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'character-covers',
  'character-covers',
  false,
  8388608,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do nothing;

drop policy if exists "character_covers_read_access" on storage.objects;
create policy "character_covers_read_access" on storage.objects
for select to authenticated
using (
  bucket_id = 'character-covers'
  and public.can_view_character(split_part(name, '/', 2)::uuid)
  and exists (
    select 1 from public.characters c
    where c.id = split_part(name, '/', 2)::uuid
      and c.owner_id::text = split_part(name, '/', 1)
  )
);

drop policy if exists "character_covers_insert_access" on storage.objects;
create policy "character_covers_insert_access" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'character-covers'
  and public.can_edit_character(split_part(name, '/', 2)::uuid)
  and exists (
    select 1 from public.characters c
    where c.id = split_part(name, '/', 2)::uuid
      and c.owner_id::text = split_part(name, '/', 1)
  )
);

drop policy if exists "character_covers_update_access" on storage.objects;
create policy "character_covers_update_access" on storage.objects
for update to authenticated
using (
  bucket_id = 'character-covers'
  and public.can_edit_character(split_part(name, '/', 2)::uuid)
)
with check (
  bucket_id = 'character-covers'
  and public.can_edit_character(split_part(name, '/', 2)::uuid)
);

drop policy if exists "character_covers_delete_access" on storage.objects;
create policy "character_covers_delete_access" on storage.objects
for delete to authenticated
using (
  bucket_id = 'character-covers'
  and public.can_edit_character(split_part(name, '/', 2)::uuid)
);

-- Privilégios de tabela para o papel autenticado; a RLS continua sendo obrigatória.
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.folders to authenticated;
grant select, insert, update, delete on public.characters to authenticated;
grant select, insert, update, delete on public.character_shares to authenticated;
