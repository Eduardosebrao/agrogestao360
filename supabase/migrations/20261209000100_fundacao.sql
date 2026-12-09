-- =============================================================================
-- AgroGestão 360 — Migration 0100: Fundação (multi-tenant, perfis, permissões,
-- auditoria e funções utilitárias)
-- US relacionadas: US-001, US-002, US-003, US-004, US-005, US-008 (auditoria)
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- -----------------------------------------------------------------------------
-- Perfis (papéis) e permissões
-- -----------------------------------------------------------------------------
create table public.roles (
  code         text primary key,
  name         text not null,
  description  text not null default '',
  scope        text not null check (scope in ('platform', 'tenant', 'farm')),
  sort_order   int  not null default 0
);
comment on table public.roles is 'Perfis de acesso do sistema (matriz de permissões em role_permissions).';

create table public.permissions (
  code         text primary key,
  module       text not null,
  description  text not null
);
comment on table public.permissions is 'Permissões granulares no formato modulo.acao.';

create table public.role_permissions (
  role_code        text not null references public.roles(code) on delete cascade,
  permission_code  text not null references public.permissions(code) on delete cascade,
  primary key (role_code, permission_code)
);

-- -----------------------------------------------------------------------------
-- Empresas (tenants)
-- -----------------------------------------------------------------------------
create table public.tenants (
  id               uuid primary key default gen_random_uuid(),
  name             text not null check (length(trim(name)) between 2 and 150),
  legal_name       text,
  document         text,                       -- CPF/CNPJ (opcional no MVP)
  is_demo          boolean not null default false,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz
);
comment on table public.tenants is 'Empresas/grupos proprietários. Todo dado de negócio pertence a um tenant.';
comment on column public.tenants.is_demo is 'Marca dados fictícios do ambiente de demonstração.';

-- -----------------------------------------------------------------------------
-- Usuários (perfil de aplicação; credenciais ficam no Supabase Auth)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id                 uuid primary key references auth.users(id) on delete cascade,
  tenant_id          uuid references public.tenants(id),
  full_name          text not null default '',
  email              text not null,
  phone              text,
  tenant_role        text references public.roles(code),  -- 'owner' = proprietário (acesso a todas as fazendas do tenant)
  is_platform_admin  boolean not null default false,
  active             boolean not null default true,
  active_farm_id     uuid,                                 -- contexto ativo (US-003); null = visão consolidada
  last_access_at     timestamptz,                          -- US-001
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid,
  updated_by         uuid,
  row_version        int not null default 1,
  sync_updated_at    timestamptz not null default now(),
  deleted_at         timestamptz
);
comment on table public.profiles is 'Dados de aplicação do usuário. Senhas NUNCA são armazenadas aqui (Supabase Auth/bcrypt).';
create index profiles_tenant_idx on public.profiles(tenant_id);

-- -----------------------------------------------------------------------------
-- Fazendas (US-005)
-- -----------------------------------------------------------------------------
create table public.farms (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references public.tenants(id),
  code              text not null check (length(trim(code)) between 1 and 20),
  name              text not null check (length(trim(name)) between 2 and 150),
  total_area_ha     numeric(12,2) not null check (total_area_ha > 0),
  planted_area_ha   numeric(12,2) not null default 0 check (planted_area_ha >= 0),
  city              text,
  state             char(2),
  owner_name        text,
  notes             text,
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid,
  updated_by        uuid,
  row_version       int not null default 1,
  sync_updated_at   timestamptz not null default now(),
  deleted_at        timestamptz,
  constraint farms_planted_lte_total check (planted_area_ha <= total_area_ha),
  constraint farms_id_tenant_uk unique (id, tenant_id)
);
-- Código único por empresa (premissa: unicidade no escopo do tenant, ignorando excluídos)
create unique index farms_tenant_code_uk on public.farms(tenant_id, upper(code)) where deleted_at is null;
create index farms_tenant_idx on public.farms(tenant_id);

alter table public.profiles
  add constraint profiles_active_farm_fk foreign key (active_farm_id) references public.farms(id) on delete set null;

-- -----------------------------------------------------------------------------
-- Vínculo usuário x fazenda, com perfil por fazenda
-- -----------------------------------------------------------------------------
create table public.user_farms (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  user_id          uuid not null references public.profiles(id) on delete cascade,
  farm_id          uuid not null,
  role_code        text not null references public.roles(code),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint user_farms_farm_fk foreign key (farm_id, tenant_id) references public.farms(id, tenant_id),
  constraint user_farms_uk unique (user_id, farm_id)
);
create index user_farms_farm_idx on public.user_farms(farm_id);

-- -----------------------------------------------------------------------------
-- Configurações por empresa (Administração > Configurações)
-- -----------------------------------------------------------------------------
create table public.tenant_settings (
  tenant_id        uuid primary key references public.tenants(id) on delete cascade,
  settings         jsonb not null default '{}'::jsonb,
  updated_at       timestamptz not null default now(),
  updated_by       uuid,
  row_version      int not null default 1
);
comment on table public.tenant_settings is 'Parâmetros configuráveis por empresa (ex.: limites de peso, intervalo padrão de doses).';

-- -----------------------------------------------------------------------------
-- Auditoria
-- -----------------------------------------------------------------------------
create table public.audit_logs (
  id              bigint generated always as identity primary key,
  tenant_id       uuid,
  farm_id         uuid,
  table_name      text not null,
  record_id       uuid,
  action          text not null check (action in ('INSERT', 'UPDATE', 'DELETE', 'SOFT_DELETE', 'LOGIN', 'CUSTOM')),
  changed_fields  text[],
  old_data        jsonb,
  new_data        jsonb,
  user_id         uuid,
  created_at      timestamptz not null default now()
);
comment on table public.audit_logs is 'Trilha de auditoria imutável (somente inserção via triggers/funções).';
create index audit_logs_record_idx on public.audit_logs(table_name, record_id, created_at desc);
create index audit_logs_tenant_idx on public.audit_logs(tenant_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Controle de sincronização (preparação para app mobile offline — US-023/US-024)
-- -----------------------------------------------------------------------------
create table public.sync_devices (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  user_id          uuid not null references public.profiles(id),
  device_name      text not null,
  platform         text not null check (platform in ('android', 'ios', 'web')),
  app_version      text,
  last_sync_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz
);

create table public.sync_operations (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants(id),
  device_id          uuid references public.sync_devices(id),
  client_request_id  uuid not null,              -- chave de idempotência gerada no dispositivo
  table_name         text not null,
  record_id          uuid,
  operation          text not null check (operation in ('INSERT', 'UPDATE', 'DELETE')),
  payload            jsonb,
  status             text not null default 'pending' check (status in ('pending', 'applied', 'conflict', 'failed')),
  attempts           int not null default 0,
  error_message      text,
  created_at         timestamptz not null default now(),
  processed_at       timestamptz,
  constraint sync_operations_idem_uk unique (tenant_id, client_request_id)
);
comment on table public.sync_operations is 'Log de operações recebidas de dispositivos offline: idempotência, falhas e reprocessamento.';

-- =============================================================================
-- Funções auxiliares de segurança (SECURITY DEFINER, usadas pelas políticas RLS)
-- =============================================================================

create or replace function public.current_profile_tenant()
returns uuid language sql stable security definer set search_path = public as $$
  select tenant_id from public.profiles
   where id = auth.uid() and active and deleted_at is null
$$;

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_platform_admin from public.profiles
                    where id = auth.uid() and active and deleted_at is null), false)
$$;

create or replace function public.is_tenant_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select tenant_role = 'owner' from public.profiles
                    where id = auth.uid() and active and deleted_at is null), false)
$$;

-- Fazendas que o usuário corrente pode acessar
create or replace function public.accessible_farm_ids()
returns setof uuid language sql stable security definer set search_path = public as $$
  select f.id
    from public.farms f
    join public.profiles p on p.id = auth.uid() and p.active and p.deleted_at is null
   where f.deleted_at is null
     and f.tenant_id = p.tenant_id
     and (p.tenant_role = 'owner'
          or exists (select 1 from public.user_farms uf
                      where uf.user_id = p.id and uf.farm_id = f.id and uf.deleted_at is null))
$$;

create or replace function public.has_farm_access(p_farm_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.accessible_farm_ids() x where x = p_farm_id)
$$;

-- Perfil efetivo do usuário em uma fazenda (proprietário prevalece)
create or replace function public.farm_role(p_farm_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select case
           when p.tenant_role = 'owner' and f.tenant_id = p.tenant_id then 'owner'
           else (select uf.role_code from public.user_farms uf
                  where uf.user_id = p.id and uf.farm_id = p_farm_id and uf.deleted_at is null)
         end
    from public.profiles p
    left join public.farms f on f.id = p_farm_id and f.deleted_at is null
   where p.id = auth.uid() and p.active and p.deleted_at is null
$$;

-- Verifica permissão do usuário em uma fazenda
create or replace function public.has_permission(p_permission text, p_farm_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.role_permissions rp
     where rp.role_code = public.farm_role(p_farm_id)
       and rp.permission_code = p_permission
  )
$$;

-- Verifica permissão em QUALQUER fazenda acessível (ou no nível do tenant, para proprietário)
create or replace function public.has_tenant_permission(p_permission text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.role_permissions rp
     where rp.permission_code = p_permission
       and (rp.role_code = (select tenant_role from public.profiles
                             where id = auth.uid() and active and deleted_at is null)
            or rp.role_code in (select uf.role_code from public.user_farms uf
                                 where uf.user_id = auth.uid() and uf.deleted_at is null))
  )
$$;

revoke all on function public.current_profile_tenant() from public, anon;
revoke all on function public.is_platform_admin() from public, anon;
revoke all on function public.is_tenant_owner() from public, anon;
revoke all on function public.accessible_farm_ids() from public, anon;
revoke all on function public.has_farm_access(uuid) from public, anon;
revoke all on function public.farm_role(uuid) from public, anon;
revoke all on function public.has_permission(text, uuid) from public, anon;
revoke all on function public.has_tenant_permission(text) from public, anon;
grant execute on function public.current_profile_tenant(), public.is_platform_admin(), public.is_tenant_owner(),
  public.accessible_farm_ids(), public.has_farm_access(uuid), public.farm_role(uuid),
  public.has_permission(text, uuid), public.has_tenant_permission(text) to authenticated, service_role;

-- =============================================================================
-- Triggers genéricos
-- =============================================================================

-- Metadados de controle + controle de concorrência otimista por row_version.
-- Se o cliente enviar row_version diferente do armazenado, a atualização é rejeitada.
create or replace function public.tg_set_row_metadata()
returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := coalesce(new.created_at, now());
    new.updated_at := new.created_at;
    new.created_by := coalesce(new.created_by, auth.uid());
    new.updated_by := coalesce(new.updated_by, new.created_by);
    new.row_version := 1;
    new.sync_updated_at := now();
  else
    if current_setting('app.internal_update', true) = 'on' then
      return new; -- atualização interna de campos desnormalizados
    end if;
    if new.row_version is distinct from old.row_version then
      raise exception 'Conflito de concorrência: o registro foi alterado por outro usuário. Recarregue e tente novamente.'
        using errcode = '40001', hint = 'row_version_conflict';
    end if;
    new.id := old.id;
    new.created_at := old.created_at;
    new.created_by := old.created_by;
    new.updated_at := now();
    new.updated_by := coalesce(auth.uid(), new.updated_by);
    new.row_version := old.row_version + 1;
    new.sync_updated_at := now();
  end if;
  return new;
end $$;

-- Deriva tenant_id a partir de farm_id (impede gravação em tenant divergente)
create or replace function public.tg_set_tenant_from_farm()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_tenant uuid;
begin
  select tenant_id into v_tenant from public.farms where id = new.farm_id;
  if v_tenant is null then
    raise exception 'Fazenda inválida.' using errcode = '23503';
  end if;
  if tg_op = 'UPDATE' and new.farm_id is distinct from old.farm_id then
    raise exception 'Não é permitido alterar a fazenda de um registro existente.' using errcode = '22023';
  end if;
  new.tenant_id := v_tenant;
  return new;
end $$;

-- Auditoria genérica: grava old/new e campos alterados
create or replace function public.tg_audit()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_old jsonb; v_new jsonb; v_changed text[]; v_action text;
  v_ignore text[] := array['updated_at', 'updated_by', 'row_version', 'sync_updated_at'];
begin
  if current_setting('app.internal_update', true) = 'on' then
    return coalesce(new, old);
  end if;
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new); v_action := 'INSERT';
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old); v_new := to_jsonb(new);
    select array_agg(key order by key) into v_changed
      from jsonb_each(v_new) n
     where not (n.key = any(v_ignore))
       and n.value is distinct from (v_old -> n.key);
    if v_changed is null then return new; end if;
    v_action := case when (v_old ->> 'deleted_at') is null and (v_new ->> 'deleted_at') is not null
                     then 'SOFT_DELETE' else 'UPDATE' end;
  else
    v_old := to_jsonb(old); v_action := 'DELETE';
  end if;

  insert into public.audit_logs (tenant_id, farm_id, table_name, record_id, action, changed_fields, old_data, new_data, user_id)
  values (
    nullif(coalesce(v_new ->> 'tenant_id', v_old ->> 'tenant_id'), '')::uuid,
    nullif(coalesce(v_new ->> 'farm_id', v_old ->> 'farm_id'), '')::uuid,
    tg_table_name,
    nullif(coalesce(v_new ->> 'id', v_old ->> 'id'), '')::uuid,
    v_action, v_changed, v_old, v_new, auth.uid()
  );
  return coalesce(new, old);
end $$;

-- Helper para aplicar os triggers padrão a uma tabela
create or replace function public.apply_standard_triggers(p_table regclass, p_with_farm boolean, p_audit boolean)
returns void language plpgsql as $$
begin
  execute format('create trigger trg_row_metadata before insert or update on %s for each row execute function public.tg_set_row_metadata()', p_table);
  if p_with_farm then
    execute format('create trigger trg_tenant_from_farm before insert or update of farm_id, tenant_id on %s for each row execute function public.tg_set_tenant_from_farm()', p_table);
  end if;
  if p_audit then
    execute format('create trigger trg_audit after insert or update or delete on %s for each row execute function public.tg_audit()', p_table);
  end if;
end $$;

select public.apply_standard_triggers('public.tenants', false, true);
select public.apply_standard_triggers('public.profiles', false, true);
select public.apply_standard_triggers('public.farms', false, true);
select public.apply_standard_triggers('public.user_farms', true, true);

-- Proteção: usuário comum não pode alterar campos sensíveis do próprio perfil
create or replace function public.tg_profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_platform_admin() then
    return new; -- service_role / admin da plataforma
  end if;
  if new.tenant_id is distinct from old.tenant_id
     or new.is_platform_admin is distinct from old.is_platform_admin then
    raise exception 'Alteração não permitida.' using errcode = '42501';
  end if;
  if (new.tenant_role is distinct from old.tenant_role or new.active is distinct from old.active)
     and not public.has_tenant_permission('users.manage') then
    raise exception 'Sem permissão para alterar perfil ou status do usuário.' using errcode = '42501';
  end if;
  if new.id = auth.uid() and new.active is distinct from old.active then
    raise exception 'Você não pode inativar o próprio usuário.' using errcode = '42501';
  end if;
  if new.tenant_role = 'owner' and old.tenant_role is distinct from 'owner' and not public.is_tenant_owner() then
    raise exception 'Somente o proprietário pode conceder o perfil de proprietário.' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.tg_profiles_guard();

-- Cria o perfil de aplicação quando um usuário é criado no Supabase Auth.
-- Usa somente raw_app_meta_data (definido apenas pelo service_role), nunca user_metadata.
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, tenant_id, full_name, email, tenant_role, is_platform_admin)
  values (
    new.id,
    nullif(new.raw_app_meta_data ->> 'tenant_id', '')::uuid,
    coalesce(new.raw_app_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    new.email,
    nullif(new.raw_app_meta_data ->> 'tenant_role', ''),
    coalesce((new.raw_app_meta_data ->> 'is_platform_admin')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_auth_user();

-- O Supabase Auth pode gravar app_metadata após o INSERT: sincroniza empresa/perfil.
-- O tenant só é definido uma vez (nunca trocado por esta via).
create or replace function public.handle_auth_user_app_meta()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.profiles p
     set tenant_id = coalesce(p.tenant_id, nullif(new.raw_app_meta_data ->> 'tenant_id', '')::uuid),
         tenant_role = coalesce(nullif(new.raw_app_meta_data ->> 'tenant_role', ''), p.tenant_role),
         is_platform_admin = coalesce((new.raw_app_meta_data ->> 'is_platform_admin')::boolean, p.is_platform_admin),
         full_name = coalesce(nullif(new.raw_app_meta_data ->> 'full_name', ''), p.full_name),
         email = new.email
   where p.id = new.id;
  return new;
end $$;

create trigger on_auth_user_updated after update of raw_app_meta_data, email on auth.users
  for each row execute function public.handle_auth_user_app_meta();

-- Ao criar uma empresa, cria suas configurações padrão
create or replace function public.tg_tenant_defaults()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.tenant_settings (tenant_id, settings) values (new.id, jsonb_build_object(
    'peso_minimo_kg', 20,
    'peso_maximo_kg', 1500,
    'alerta_dias_proxima_dose', 15,
    'gmd_meta_confinamento_kg', 1.4
  )) on conflict do nothing;
  return new;
end $$;
create trigger trg_tenant_defaults after insert on public.tenants
  for each row execute function public.tg_tenant_defaults();
