-- =============================================================================
-- AgroGestão 360 — Migration 20261216-0100: Sócios / proprietários (EXT-05)
--
-- Pedido de 14/12/2026: uma fazenda pode ter mais de um proprietário
-- (ex.: Fazenda Cocal — Hermas Brandão 70%, Hermas Brandão Junior 30%) e um
-- animal pode ter donos diferentes dos donos da fazenda onde está
-- (ex.: Eduardo Sebrão possui 50% de algumas vacas da Fazenda Joia).
--
-- Modelo (ver ASSUMPTIONS.md):
--   * owners ............ cadastro de pessoas/empresas sócias (não são usuários
--                         do sistema; podem nem ter login).
--   * farm_owners ....... participação (%) de cada sócio em cada fazenda.
--   * animal_owners ..... participação (%) própria do animal. Sem linhas aqui,
--                         o animal pertence aos sócios da fazenda, na mesma
--                         proporção (padrão).
--   * A soma das participações de uma fazenda ou de um animal é sempre 100%
--     (ou nenhuma participação). Garantido por trigger de restrição adiado,
--     verificado ao final da transação.
--   * Alterações sempre por RPC (set_farm_owners / set_animal_owners), que
--     substituem o conjunto inteiro de uma vez. Exclusão sempre lógica.
-- =============================================================================

insert into public.permissions (code, module, description) values
  ('owners.manage', 'Fazendas', 'Cadastrar sócios/proprietários e definir a participação (%) em fazendas e animais');

insert into public.role_permissions (role_code, permission_code)
select r, 'owners.manage' from unnest(array['owner', 'farm_admin']) r;

-- Ajustar sócios é permitido também em fazenda inativa (é cadastro, não operação)
create or replace function public.has_permission(p_permission text, p_farm_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.role_permissions rp
     where rp.role_code = public.farm_role(p_farm_id)
       and rp.permission_code = p_permission
  )
  and (p_permission in ('farms.manage', 'users.manage', 'dashboard.view', 'animals.view', 'audit.view', 'owners.manage')
       or exists (select 1 from public.farms where id = p_farm_id and active and deleted_at is null))
$$;

-- -----------------------------------------------------------------------------
-- Cadastro de sócios / proprietários (escopo da empresa)
-- -----------------------------------------------------------------------------
create table public.owners (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  name             text not null check (length(trim(name)) between 2 and 150),
  document         text check (document is null or length(trim(document)) between 3 and 20),  -- CPF/CNPJ
  phone            text check (phone is null or length(trim(phone)) <= 30),
  email            text check (email is null or length(trim(email)) <= 150),
  notes            text check (notes is null or length(notes) <= 1000),
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint owners_id_tenant_uk unique (id, tenant_id)
);
comment on table public.owners is 'Sócios/proprietários (pessoas ou empresas) donos de fazendas e animais. Não são usuários do sistema.';
create unique index owners_tenant_name_uk on public.owners(tenant_id, upper(trim(name))) where deleted_at is null;
create index owners_sync_idx on public.owners(tenant_id, sync_updated_at);
select public.apply_standard_triggers('public.owners', false, true);
create trigger trg_default_tenant before insert or update on public.owners
  for each row execute function public.tg_default_tenant();

-- -----------------------------------------------------------------------------
-- Participação na fazenda
-- -----------------------------------------------------------------------------
create table public.farm_owners (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  farm_id          uuid not null,
  owner_id         uuid not null,
  share_pct        numeric(5,2) not null check (share_pct > 0 and share_pct <= 100),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint farm_owners_farm_fk foreign key (farm_id, tenant_id) references public.farms(id, tenant_id),
  constraint farm_owners_owner_fk foreign key (owner_id, tenant_id) references public.owners(id, tenant_id)
);
comment on table public.farm_owners is 'Participação (%) de cada sócio em uma fazenda. Soma = 100% por fazenda.';
create unique index farm_owners_uk on public.farm_owners(farm_id, owner_id) where deleted_at is null;
create index farm_owners_owner_idx on public.farm_owners(owner_id) where deleted_at is null;
create index farm_owners_sync_idx on public.farm_owners(tenant_id, sync_updated_at);
select public.apply_standard_triggers('public.farm_owners', true, true);

-- -----------------------------------------------------------------------------
-- Participação própria do animal (sobrepõe a da fazenda)
-- -----------------------------------------------------------------------------
create table public.animal_owners (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  farm_id          uuid not null,
  animal_id        uuid not null,
  owner_id         uuid not null,
  share_pct        numeric(5,2) not null check (share_pct > 0 and share_pct <= 100),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint animal_owners_animal_fk foreign key (animal_id, farm_id) references public.animals(id, farm_id),
  constraint animal_owners_farm_fk foreign key (farm_id, tenant_id) references public.farms(id, tenant_id),
  constraint animal_owners_owner_fk foreign key (owner_id, tenant_id) references public.owners(id, tenant_id)
);
comment on table public.animal_owners is 'Participação (%) própria de um animal. Sem linhas, o animal segue os sócios da fazenda.';
create unique index animal_owners_uk on public.animal_owners(animal_id, owner_id) where deleted_at is null;
create index animal_owners_owner_idx on public.animal_owners(owner_id) where deleted_at is null;
create index animal_owners_farm_idx on public.animal_owners(farm_id) where deleted_at is null;
create index animal_owners_sync_idx on public.animal_owners(tenant_id, sync_updated_at);
select public.apply_standard_triggers('public.animal_owners', true, true);

-- -----------------------------------------------------------------------------
-- Soma = 100% (verificada no fim da transação, depois de todas as alterações)
-- -----------------------------------------------------------------------------
create or replace function public.fmt_pct(p numeric)
returns text language sql immutable as $$
  select replace(trim_scale(round(p, 2))::text, '.', ',') || '%'
$$;

create or replace function public.tg_check_farm_shares()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_sum numeric; v_farm uuid := coalesce(new.farm_id, old.farm_id); v_name text;
begin
  select coalesce(sum(share_pct), 0) into v_sum from public.farm_owners where farm_id = v_farm and deleted_at is null;
  if v_sum <> 0 and v_sum <> 100 then
    select name into v_name from public.farms where id = v_farm;
    raise exception 'A soma das participações dos sócios da fazenda % deve ser 100%% (hoje: %).', v_name, public.fmt_pct(v_sum)
      using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger trg_farm_owners_sum after insert or update on public.farm_owners
  deferrable initially deferred for each row execute function public.tg_check_farm_shares();

create or replace function public.tg_check_animal_shares()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_sum numeric; v_animal uuid := coalesce(new.animal_id, old.animal_id); v_tag text;
begin
  select coalesce(sum(share_pct), 0) into v_sum from public.animal_owners where animal_id = v_animal and deleted_at is null;
  if v_sum <> 0 and v_sum <> 100 then
    select ear_tag into v_tag from public.animals where id = v_animal;
    raise exception 'A soma das participações dos sócios do animal % deve ser 100%% (hoje: %).', v_tag, public.fmt_pct(v_sum)
      using errcode = '23514';
  end if;
  return null;
end $$;
create constraint trigger trg_animal_owners_sum after insert or update on public.animal_owners
  deferrable initially deferred for each row execute function public.tg_check_animal_shares();

-- Sócio com participação vigente não pode ser excluído (pode ser inativado)
create or replace function public.tg_owners_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_f int; v_a int;
begin
  if tg_op = 'UPDATE' and old.deleted_at is null and new.deleted_at is not null then
    select count(*) into v_f from public.farm_owners where owner_id = old.id and deleted_at is null;
    select count(*) into v_a from public.animal_owners where owner_id = old.id and deleted_at is null;
    if v_f + v_a > 0 then
      raise exception 'O sócio ainda tem participação em % fazenda(s) e % animal(is). Retire essas participações antes de excluir, ou apenas inative o cadastro.', v_f, v_a
        using errcode = '22023';
    end if;
  end if;
  new.name := trim(new.name);
  new.document := nullif(trim(new.document), '');
  return new;
end $$;
create trigger trg_owners_guard before insert or update on public.owners
  for each row execute function public.tg_owners_guard();

-- Animal ou fazenda excluídos: participações deixam de valer junto
create or replace function public.tg_cascade_owner_shares()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    if tg_table_name = 'animals' then
      update public.animal_owners set deleted_at = now() where animal_id = new.id and deleted_at is null;
    else
      update public.farm_owners set deleted_at = now() where farm_id = new.id and deleted_at is null;
    end if;
  end if;
  return null;
end $$;
create trigger trg_cascade_owner_shares after update of deleted_at on public.animals
  for each row execute function public.tg_cascade_owner_shares();
create trigger trg_cascade_owner_shares after update of deleted_at on public.farms
  for each row execute function public.tg_cascade_owner_shares();

-- -----------------------------------------------------------------------------
-- RLS
-- -----------------------------------------------------------------------------
alter table public.owners enable row level security;
alter table public.owners force row level security;
create policy owners_select on public.owners for select to authenticated
  using (tenant_id = public.current_profile_tenant());
create policy owners_insert on public.owners for insert to authenticated
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('owners.manage'));
create policy owners_update on public.owners for update to authenticated
  using (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('owners.manage'))
  with check (tenant_id = public.current_profile_tenant() and public.has_tenant_permission('owners.manage'));

alter table public.farm_owners enable row level security;
alter table public.farm_owners force row level security;
create policy farm_owners_select on public.farm_owners for select to authenticated
  using (public.has_farm_access(farm_id));
create policy farm_owners_insert on public.farm_owners for insert to authenticated
  with check (public.has_permission('owners.manage', farm_id));
create policy farm_owners_update on public.farm_owners for update to authenticated
  using (public.has_permission('owners.manage', farm_id))
  with check (public.has_permission('owners.manage', farm_id));

alter table public.animal_owners enable row level security;
alter table public.animal_owners force row level security;
create policy animal_owners_select on public.animal_owners for select to authenticated
  using (public.has_farm_access(farm_id));
create policy animal_owners_insert on public.animal_owners for insert to authenticated
  with check (public.has_permission('owners.manage', farm_id));
create policy animal_owners_update on public.animal_owners for update to authenticated
  using (public.has_permission('owners.manage', farm_id))
  with check (public.has_permission('owners.manage', farm_id));

revoke all on public.owners, public.farm_owners, public.animal_owners from anon;
grant select, insert, update on public.owners, public.farm_owners, public.animal_owners to authenticated;

-- -----------------------------------------------------------------------------
-- Validação de uma lista de participações: [{"owner_id": "...", "share_pct": 70}, ...]
-- Lista vazia é válida (= sem participação definida).
-- -----------------------------------------------------------------------------
create or replace function public.parse_owner_shares(p_shares jsonb, p_tenant uuid)
returns table (owner_id uuid, share_pct numeric)
language plpgsql stable security definer set search_path = public as $$
declare v_item jsonb; v_owner record; v_pct numeric; v_sum numeric := 0; v_seen uuid[] := '{}';
begin
  if p_shares is null or jsonb_typeof(p_shares) <> 'array' then
    raise exception 'Lista de participações inválida.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_shares) > 50 then
    raise exception 'Informe no máximo 50 sócios.' using errcode = '22023';
  end if;
  for v_item in select value from jsonb_array_elements(p_shares) loop
    begin
      owner_id := (v_item ->> 'owner_id')::uuid;
      v_pct := (v_item ->> 'share_pct')::numeric;
    exception when others then
      raise exception 'Participação inválida: selecione o sócio e informe o percentual.' using errcode = '22023';
    end;
    if owner_id is null or v_pct is null then
      raise exception 'Participação inválida: selecione o sócio e informe o percentual.' using errcode = '22023';
    end if;
    select o.id, o.name, o.active into v_owner from public.owners o
     where o.id = owner_id and o.tenant_id = p_tenant and o.deleted_at is null;
    if v_owner.id is null then
      raise exception 'Sócio não encontrado.' using errcode = '22023';
    end if;
    if owner_id = any(v_seen) then
      raise exception 'O sócio % foi informado mais de uma vez.', v_owner.name using errcode = '22023';
    end if;
    if v_pct <= 0 or v_pct > 100 or v_pct <> round(v_pct, 2) then
      raise exception 'Percentual inválido para %: use um valor maior que 0 e até 100, com no máximo 2 casas decimais.', v_owner.name using errcode = '22023';
    end if;
    v_seen := v_seen || owner_id;
    v_sum := v_sum + v_pct;
    share_pct := v_pct;
    return next;
  end loop;
  if cardinality(v_seen) > 0 and v_sum <> 100 then
    raise exception 'A soma das participações deve ser 100%% (hoje: %).', public.fmt_pct(v_sum) using errcode = '22023';
  end if;
end $$;
revoke all on function public.parse_owner_shares(jsonb, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- RPC: definir os sócios de uma fazenda (substitui o conjunto inteiro)
-- -----------------------------------------------------------------------------
create or replace function public.set_farm_owners(p_farm_id uuid, p_shares jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare v_farm record; v_new record; v_n int := 0;
begin
  select id, tenant_id into v_farm from public.farms where id = p_farm_id and deleted_at is null for update;
  if v_farm.id is null or not public.has_farm_access(v_farm.id) then
    raise exception 'Fazenda não encontrada.' using errcode = '22023';
  end if;
  if not public.has_permission('owners.manage', v_farm.id) then
    raise exception 'Somente o proprietário ou o administrador da fazenda pode definir os sócios.' using errcode = '42501';
  end if;

  create temp table if not exists _shares (owner_id uuid, share_pct numeric) on commit drop;
  truncate _shares;
  insert into _shares select * from public.parse_owner_shares(p_shares, v_farm.tenant_id);

  -- sai quem não está mais na lista
  update public.farm_owners fo set deleted_at = now()
   where fo.farm_id = v_farm.id and fo.deleted_at is null
     and not exists (select 1 from _shares s where s.owner_id = fo.owner_id);
  -- ajusta o percentual de quem continua; inclui quem é novo
  for v_new in select * from _shares loop
    update public.farm_owners set share_pct = v_new.share_pct
     where farm_id = v_farm.id and owner_id = v_new.owner_id and deleted_at is null and share_pct <> v_new.share_pct;
    if not exists (select 1 from public.farm_owners where farm_id = v_farm.id and owner_id = v_new.owner_id and deleted_at is null) then
      insert into public.farm_owners (tenant_id, farm_id, owner_id, share_pct)
      values (v_farm.tenant_id, v_farm.id, v_new.owner_id, v_new.share_pct);
    end if;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;

-- -----------------------------------------------------------------------------
-- RPC: definir os sócios de um ou vários animais (tudo ou nada).
-- Lista vazia = o animal volta a seguir os sócios da fazenda.
-- -----------------------------------------------------------------------------
create or replace function public.set_animal_owners(p_animal_ids uuid[], p_shares jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare v_tenant uuid := public.current_profile_tenant(); v_id uuid; r record; v_new record; v_count int := 0;
  v_checked uuid[] := '{}';
begin
  if coalesce(array_length(p_animal_ids, 1), 0) = 0 then
    raise exception 'Selecione ao menos um animal.' using errcode = '22023';
  end if;
  if array_length(p_animal_ids, 1) > 1000 then
    raise exception 'Defina os sócios de no máximo 1.000 animais por vez.' using errcode = '22023';
  end if;

  create temp table if not exists _shares (owner_id uuid, share_pct numeric) on commit drop;
  truncate _shares;
  insert into _shares select * from public.parse_owner_shares(p_shares, v_tenant);

  foreach v_id in array (select array_agg(distinct x) from unnest(p_animal_ids) x) loop
    select a.id, a.farm_id, a.tenant_id, a.ear_tag into r
      from public.animals a where a.id = v_id and a.deleted_at is null for update;
    if r.id is null or not public.has_farm_access(r.farm_id) then
      raise exception 'Animal não encontrado.' using errcode = '22023';
    end if;
    if not (r.farm_id = any(v_checked)) then
      if not public.has_permission('owners.manage', r.farm_id) then
        raise exception 'Somente o proprietário ou o administrador da fazenda pode definir os sócios dos animais.' using errcode = '42501';
      end if;
      v_checked := v_checked || r.farm_id;
    end if;

    update public.animal_owners ao set deleted_at = now()
     where ao.animal_id = r.id and ao.deleted_at is null
       and not exists (select 1 from _shares s where s.owner_id = ao.owner_id);
    for v_new in select * from _shares loop
      update public.animal_owners set share_pct = v_new.share_pct
       where animal_id = r.id and owner_id = v_new.owner_id and deleted_at is null and share_pct <> v_new.share_pct;
      if not exists (select 1 from public.animal_owners where animal_id = r.id and owner_id = v_new.owner_id and deleted_at is null) then
        insert into public.animal_owners (tenant_id, farm_id, animal_id, owner_id, share_pct)
        values (r.tenant_id, r.farm_id, r.id, v_new.owner_id, v_new.share_pct);
      end if;
    end loop;
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke execute on function public.set_farm_owners(uuid, jsonb), public.set_animal_owners(uuid[], jsonb) from anon, public;
grant execute on function public.set_farm_owners(uuid, jsonb), public.set_animal_owners(uuid[], jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Sócios efetivos de cada animal (próprios do animal ou, na falta, da fazenda)
-- -----------------------------------------------------------------------------
create or replace view public.v_animal_owners with (security_invoker = true) as
select a.id as animal_id, a.tenant_id, a.farm_id, s.owner_id, o.name as owner_name, s.share_pct, s.source
  from public.animals a
  cross join lateral (
    select ao.owner_id, ao.share_pct, 'animal'::text as source
      from public.animal_owners ao where ao.animal_id = a.id and ao.deleted_at is null
    union all
    select fo.owner_id, fo.share_pct, 'fazenda'::text
      from public.farm_owners fo
     where fo.farm_id = a.farm_id and fo.deleted_at is null
       and not exists (select 1 from public.animal_owners ao2 where ao2.animal_id = a.id and ao2.deleted_at is null)
  ) s
  join public.owners o on o.id = s.owner_id
 where a.deleted_at is null;
comment on view public.v_animal_owners is 'Participação efetiva por animal. source = animal (própria) ou fazenda (padrão).';

-- v_animals ganha os sócios efetivos (para filtrar a listagem por sócio)
create or replace view public.v_animals with (security_invoker = true) as
select a.*, fm.name as farm_name, fm.code as farm_code,
       c.name as category_name, l.code as lot_code, l.name as lot_name,
       fa.feedlot_lot_id as active_feedlot_lot_id, fl.code as active_feedlot_lot_code,
       case when a.birth_date is not null then (extract(year from age(current_date, a.birth_date)) * 12
                                              + extract(month from age(current_date, a.birth_date)))::int end as age_months,
       coalesce(
         (select array_agg(ao.owner_id) from public.animal_owners ao where ao.animal_id = a.id and ao.deleted_at is null),
         (select array_agg(fo.owner_id) from public.farm_owners fo where fo.farm_id = a.farm_id and fo.deleted_at is null),
         '{}'::uuid[]) as owner_ids,
       exists (select 1 from public.animal_owners ao where ao.animal_id = a.id and ao.deleted_at is null) as has_own_owners
  from public.animals a
  join public.farms fm on fm.id = a.farm_id
  join public.animal_categories c on c.id = a.category_id
  left join public.lots l on l.id = a.lot_id
  left join public.feedlot_animals fa on fa.animal_id = a.id and fa.exit_date is null and fa.deleted_at is null
  left join public.feedlot_lots fl on fl.id = fa.feedlot_lot_id
 where a.deleted_at is null;

grant select on public.v_animal_owners, public.v_animals to authenticated;

-- -----------------------------------------------------------------------------
-- Resumo por sócio: fazendas (%), animais ativos com participação e
-- "cabeças equivalentes" (soma dos percentuais / 100) nas fazendas informadas.
-- Roda sob RLS do usuário (security invoker).
-- -----------------------------------------------------------------------------
create or replace function public.owner_summary(p_farm_ids uuid[] default null)
returns table (owner_id uuid, name text, document text, phone text, email text, notes text, active boolean,
               row_version int, farms jsonb, animals int, equivalent_heads numeric)
language sql stable security invoker set search_path = public as $$
  select o.id, o.name, o.document, o.phone, o.email, o.notes, o.active, o.row_version,
         coalesce((select jsonb_agg(jsonb_build_object('farm_id', f.id, 'code', f.code, 'name', f.name, 'share_pct', fo.share_pct)
                                    order by f.name)
                     from public.farm_owners fo join public.farms f on f.id = fo.farm_id and f.deleted_at is null
                    where fo.owner_id = o.id and fo.deleted_at is null
                      and (p_farm_ids is null or fo.farm_id = any(p_farm_ids))), '[]'::jsonb),
         coalesce(x.animals, 0)::int,
         coalesce(x.heads, 0)
    from public.owners o
    left join lateral (
      select count(*) as animals, round(sum(v.share_pct) / 100, 2) as heads
        from public.v_animal_owners v join public.animals a on a.id = v.animal_id
       where v.owner_id = o.id and a.status = 'ativo'
         and (p_farm_ids is null or v.farm_id = any(p_farm_ids))
    ) x on true
   where o.deleted_at is null
   order by o.active desc, o.name
$$;
revoke execute on function public.owner_summary(uuid[]) from anon, public;
grant execute on function public.owner_summary(uuid[]) to authenticated;

-- -----------------------------------------------------------------------------
-- Migração de dados: o antigo campo "Responsável / proprietário" da fazenda
-- vira um sócio com 100% da fazenda (pode ser ajustado depois na tela).
-- -----------------------------------------------------------------------------
insert into public.owners (tenant_id, name)
select distinct on (f.tenant_id, upper(trim(f.owner_name))) f.tenant_id, trim(f.owner_name)
  from public.farms f
 where f.deleted_at is null and length(trim(coalesce(f.owner_name, ''))) >= 2
 order by f.tenant_id, upper(trim(f.owner_name)), f.created_at;

insert into public.farm_owners (tenant_id, farm_id, owner_id, share_pct)
select f.tenant_id, f.id, o.id, 100
  from public.farms f
  join public.owners o on o.tenant_id = f.tenant_id and upper(o.name) = upper(trim(f.owner_name)) and o.deleted_at is null
 where f.deleted_at is null;

comment on column public.farms.owner_name is 'Obsoleto desde EXT-05: use farm_owners. Mantido apenas como histórico.';
