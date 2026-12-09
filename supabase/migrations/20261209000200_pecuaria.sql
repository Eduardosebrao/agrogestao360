-- =============================================================================
-- AgroGestão 360 — Migration 0200: Pecuária, lotes, movimentações, pesagens,
-- equipamentos. US-006..US-013
-- =============================================================================

-- Categorias de animais (cadastro auxiliar). tenant_id nulo = categoria padrão do sistema.
create table public.animal_categories (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid references public.tenants(id),
  code             text not null,
  name             text not null,
  sex              char(1) check (sex in ('M', 'F')),   -- restrição opcional de sexo
  sort_order       int not null default 0,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz
);
create unique index animal_categories_code_uk
  on public.animal_categories(coalesce(tenant_id, '00000000-0000-0000-0000-000000000000'::uuid), upper(code))
  where deleted_at is null;
select public.apply_standard_triggers('public.animal_categories', false, true);

-- Lotes de manejo (US-009)
create table public.lots (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  farm_id          uuid not null,
  code             text not null check (length(trim(code)) between 1 and 30),
  name             text,
  category_id      uuid references public.animal_categories(id),
  description      text,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint lots_farm_fk foreign key (farm_id, tenant_id) references public.farms(id, tenant_id),
  constraint lots_id_farm_uk unique (id, farm_id)
);
create unique index lots_farm_code_uk on public.lots(farm_id, upper(code)) where deleted_at is null;
select public.apply_standard_triggers('public.lots', true, true);

-- Animais (US-006/007/008). id = identificador interno permanente.
create table public.animals (
  id                  uuid primary key default gen_random_uuid(),
  tenant_id           uuid not null references public.tenants(id),
  farm_id             uuid not null,
  ear_tag             text not null check (length(trim(ear_tag)) between 1 and 30),  -- brinco
  rfid                text check (rfid is null or length(trim(rfid)) between 4 and 64),
  name                text,
  sex                 char(1) not null check (sex in ('M', 'F')),
  category_id         uuid not null references public.animal_categories(id),
  lot_id              uuid,
  breed               text,
  coat                text,                         -- pelagem
  birth_date          date,
  entry_date          date not null default current_date,
  origin              text not null default 'nascimento' check (origin in ('nascimento', 'compra', 'transferencia', 'outro')),
  status              text not null default 'ativo' check (status in ('ativo', 'vendido', 'morto', 'transferido', 'inativo')),
  notes               text,
  last_weight_kg      numeric(8,2),                -- desnormalizado via trigger de pesagens
  last_weighing_at    timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  created_by          uuid,
  updated_by          uuid,
  row_version         int not null default 1,
  sync_updated_at     timestamptz not null default now(),
  deleted_at          timestamptz,
  constraint animals_farm_fk foreign key (farm_id, tenant_id) references public.farms(id, tenant_id),
  constraint animals_lot_fk foreign key (lot_id, farm_id) references public.lots(id, farm_id),
  constraint animals_id_farm_uk unique (id, farm_id),
  constraint animals_birth_chk check (birth_date is null or birth_date <= current_date)
);
comment on column public.animals.id is 'Identificador interno permanente; independe de brinco/RFID.';
comment on column public.animals.status is 'Status do animal. No MVP a UI só opera com "ativo"; demais valores preparados para evoluções (vendas/óbitos).';
-- Brinco único por fazenda (backlog US-006)
create unique index animals_farm_eartag_uk on public.animals(farm_id, upper(ear_tag)) where deleted_at is null;
-- RFID único na empresa (premissa: o chip identifica o animal em qualquer fazenda do grupo)
create unique index animals_tenant_rfid_uk on public.animals(tenant_id, upper(rfid)) where rfid is not null and deleted_at is null;
create index animals_farm_lot_idx on public.animals(farm_id, lot_id) where deleted_at is null;
create index animals_category_idx on public.animals(category_id);
create index animals_eartag_trgm on public.animals using gin (ear_tag extensions.gin_trgm_ops);
select public.apply_standard_triggers('public.animals', true, true);

-- Valida sexo x categoria
create or replace function public.tg_animals_validate()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_cat_sex char(1); v_cat_tenant uuid;
begin
  select sex, tenant_id into v_cat_sex, v_cat_tenant from public.animal_categories where id = new.category_id;
  if v_cat_tenant is not null and v_cat_tenant <> new.tenant_id then
    raise exception 'Categoria inválida para esta empresa.' using errcode = '22023';
  end if;
  if v_cat_sex is not null and v_cat_sex <> new.sex then
    raise exception 'A categoria selecionada não é compatível com o sexo do animal.' using errcode = '22023';
  end if;
  new.ear_tag := upper(trim(new.ear_tag));
  new.rfid := nullif(upper(trim(new.rfid)), '');
  return new;
end $$;
create trigger trg_animals_validate before insert or update on public.animals
  for each row execute function public.tg_animals_validate();

-- Movimentações entre lotes (US-010) — histórico imutável
create table public.animal_movements (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  farm_id          uuid not null,
  animal_id        uuid not null,
  from_lot_id      uuid,
  to_lot_id        uuid,
  movement_date    date not null default current_date,
  reason           text,
  batch_id         uuid,           -- agrupa movimentações feitas em uma mesma operação
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint animal_movements_animal_fk foreign key (animal_id, farm_id) references public.animals(id, farm_id),
  constraint animal_movements_from_fk foreign key (from_lot_id, farm_id) references public.lots(id, farm_id),
  constraint animal_movements_to_fk foreign key (to_lot_id, farm_id) references public.lots(id, farm_id),
  constraint animal_movements_diff_chk check (from_lot_id is distinct from to_lot_id),
  constraint animal_movements_date_chk check (movement_date <= current_date + 1)
);
create index animal_movements_animal_idx on public.animal_movements(animal_id, movement_date desc);
create index animal_movements_farm_idx on public.animal_movements(farm_id, movement_date desc);
select public.apply_standard_triggers('public.animal_movements', true, true);

-- Equipamentos (balanças, leitores RFID) — camada de integração
create table public.equipment (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  farm_id          uuid not null,
  name             text not null,
  equipment_type   text not null check (equipment_type in ('balanca', 'leitor_rfid', 'bastao_rfid')),
  connection_type  text not null check (connection_type in ('tcp_ip', 'bluetooth', 'serial', 'simulador')),
  manufacturer     text,
  model            text,
  address          text,         -- IP ou MAC/endereço Bluetooth
  port             int check (port is null or port between 1 and 65535),
  settings         jsonb not null default '{}'::jsonb,
  is_simulator     boolean not null default false,
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint equipment_farm_fk foreign key (farm_id, tenant_id) references public.farms(id, tenant_id),
  constraint equipment_simulator_chk check (is_simulator = (connection_type = 'simulador'))
);
select public.apply_standard_triggers('public.equipment', true, true);

-- Pesagens (US-011/012/013) — histórico preservado (sem edição; correção via exclusão lógica)
create table public.weighings (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants(id),
  farm_id            uuid not null,
  animal_id          uuid not null,
  lot_id             uuid,                    -- lote do animal no momento da pesagem
  weight_kg          numeric(8,2) not null check (weight_kg > 0 and weight_kg <= 2000),
  weighed_at         timestamptz not null default now(),
  source             text not null default 'manual'
                     check (source in ('manual', 'simulador', 'balanca_tcp', 'balanca_bluetooth', 'entrada_confinamento', 'importacao')),
  equipment_id       uuid references public.equipment(id),
  rfid_read          text,
  client_request_id  uuid,                    -- idempotência (offline / reenvio)
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid,
  updated_by         uuid,
  row_version        int not null default 1,
  sync_updated_at    timestamptz not null default now(),
  deleted_at         timestamptz,
  constraint weighings_animal_fk foreign key (animal_id, farm_id) references public.animals(id, farm_id),
  constraint weighings_lot_fk foreign key (lot_id, farm_id) references public.lots(id, farm_id),
  constraint weighings_date_chk check (weighed_at <= now() + interval '1 day')
);
create unique index weighings_idem_uk on public.weighings(tenant_id, client_request_id) where client_request_id is not null;
create index weighings_animal_idx on public.weighings(animal_id, weighed_at desc) where deleted_at is null;
create index weighings_farm_date_idx on public.weighings(farm_id, weighed_at desc) where deleted_at is null;
select public.apply_standard_triggers('public.weighings', true, true);

-- Pesagens não podem ter peso/animal/data alterados (histórico preservado)
create or replace function public.tg_weighings_immutable()
returns trigger language plpgsql as $$
begin
  if new.weight_kg is distinct from old.weight_kg or new.animal_id is distinct from old.animal_id
     or new.weighed_at is distinct from old.weighed_at then
    raise exception 'Pesagens não podem ser alteradas. Exclua o registro incorreto e lance uma nova pesagem.'
      using errcode = '42501';
  end if;
  return new;
end $$;
create trigger trg_weighings_immutable before update on public.weighings
  for each row execute function public.tg_weighings_immutable();

-- Preenche lote atual e mantém último peso desnormalizado no animal
create or replace function public.tg_weighings_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.lot_id is null then
    select lot_id into new.lot_id from public.animals where id = new.animal_id;
  end if;
  return new;
end $$;
create trigger trg_weighings_before_insert before insert on public.weighings
  for each row execute function public.tg_weighings_before_insert();

create or replace function public.refresh_animal_last_weight(p_animal_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_w numeric; v_at timestamptz;
begin
  select weight_kg, weighed_at into v_w, v_at from public.weighings
   where animal_id = p_animal_id and deleted_at is null
   order by weighed_at desc, created_at desc limit 1;
  -- atualização interna: não incrementa row_version nem gera auditoria
  perform set_config('app.internal_update', 'on', true);
  update public.animals set last_weight_kg = v_w, last_weighing_at = v_at
   where id = p_animal_id
     and (last_weight_kg is distinct from v_w or last_weighing_at is distinct from v_at);
  perform set_config('app.internal_update', 'off', true);
end $$;
revoke all on function public.refresh_animal_last_weight(uuid) from public, anon, authenticated;

create or replace function public.tg_weighings_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.refresh_animal_last_weight(coalesce(new.animal_id, old.animal_id));
  return null;
end $$;
create trigger trg_weighings_after after insert or update or delete on public.weighings
  for each row execute function public.tg_weighings_after();
