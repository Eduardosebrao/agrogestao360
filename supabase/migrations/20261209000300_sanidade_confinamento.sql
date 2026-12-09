-- =============================================================================
-- AgroGestão 360 — Migration 0300: Sanidade (US-014/015) e Confinamento (US-016..020)
-- =============================================================================

-- Produtos sanitários (cadastro auxiliar): vacinas e vermífugos. Escopo: empresa.
create table public.health_products (
  id                     uuid primary key default gen_random_uuid(),
  tenant_id              uuid not null references public.tenants(id),
  kind                   text not null check (kind in ('vacina', 'vermifugo')),
  name                   text not null check (length(trim(name)) between 2 and 120),
  manufacturer           text,
  target                 text,                 -- doença alvo / princípio ativo
  default_interval_days  int check (default_interval_days is null or default_interval_days between 1 and 3650),
  default_dose           text,
  active                 boolean not null default true,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  created_by             uuid,
  updated_by             uuid,
  row_version            int not null default 1,
  sync_updated_at        timestamptz not null default now(),
  deleted_at             timestamptz,
  constraint health_products_id_tenant_uk unique (id, tenant_id)
);
create unique index health_products_name_uk on public.health_products(tenant_id, kind, upper(name)) where deleted_at is null;
select public.apply_standard_triggers('public.health_products', false, true);

-- Vacinações (US-014)
create table public.vaccinations (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants(id),
  farm_id              uuid not null,
  animal_id            uuid not null,
  product_id           uuid not null,
  applied_at           date not null default current_date,
  dose                 text,
  product_batch        text,                 -- partida/lote do fabricante
  responsible_name     text not null check (length(trim(responsible_name)) >= 2),
  responsible_user_id  uuid references public.profiles(id),
  next_dose_date       date,
  notes                text,
  client_request_id    uuid,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid,
  updated_by           uuid,
  row_version          int not null default 1,
  sync_updated_at      timestamptz not null default now(),
  deleted_at           timestamptz,
  constraint vaccinations_animal_fk foreign key (animal_id, farm_id) references public.animals(id, farm_id),
  constraint vaccinations_product_fk foreign key (product_id, tenant_id) references public.health_products(id, tenant_id),
  constraint vaccinations_next_chk check (next_dose_date is null or next_dose_date > applied_at),
  constraint vaccinations_date_chk check (applied_at <= current_date + 1)
);
create unique index vaccinations_idem_uk on public.vaccinations(tenant_id, client_request_id) where client_request_id is not null;
create index vaccinations_animal_idx on public.vaccinations(animal_id, applied_at desc);
create index vaccinations_farm_idx on public.vaccinations(farm_id, applied_at desc);
create index vaccinations_next_idx on public.vaccinations(farm_id, next_dose_date) where next_dose_date is not null and deleted_at is null;
select public.apply_standard_triggers('public.vaccinations', true, true);

-- Vermifugações (US-015)
create table public.dewormings (
  id                   uuid primary key default gen_random_uuid(),
  tenant_id            uuid not null references public.tenants(id),
  farm_id              uuid not null,
  animal_id            uuid not null,
  product_id           uuid not null,
  applied_at           date not null,
  dose                 text,
  responsible_name     text,
  responsible_user_id  uuid references public.profiles(id),
  next_application_date date,
  notes                text,
  client_request_id    uuid,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid,
  updated_by           uuid,
  row_version          int not null default 1,
  sync_updated_at      timestamptz not null default now(),
  deleted_at           timestamptz,
  constraint dewormings_animal_fk foreign key (animal_id, farm_id) references public.animals(id, farm_id),
  constraint dewormings_product_fk foreign key (product_id, tenant_id) references public.health_products(id, tenant_id),
  constraint dewormings_next_chk check (next_application_date is null or next_application_date > applied_at),
  constraint dewormings_date_chk check (applied_at <= current_date + 1)
);
create unique index dewormings_idem_uk on public.dewormings(tenant_id, client_request_id) where client_request_id is not null;
create index dewormings_animal_idx on public.dewormings(animal_id, applied_at desc);
create index dewormings_farm_idx on public.dewormings(farm_id, applied_at desc);
select public.apply_standard_triggers('public.dewormings', true, true);

-- Garante que o produto é do tipo correto
create or replace function public.tg_health_product_kind()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_kind text; v_expected text := tg_argv[0];
begin
  select kind into v_kind from public.health_products where id = new.product_id;
  if v_kind is distinct from v_expected then
    raise exception 'Produto inválido: selecione um produto do tipo %.', v_expected using errcode = '22023';
  end if;
  return new;
end $$;
create trigger trg_vaccinations_kind before insert or update of product_id on public.vaccinations
  for each row execute function public.tg_health_product_kind('vacina');
create trigger trg_dewormings_kind before insert or update of product_id on public.dewormings
  for each row execute function public.tg_health_product_kind('vermifugo');

-- -----------------------------------------------------------------------------
-- Confinamento
-- -----------------------------------------------------------------------------

-- Currais (US-016)
create table public.pens (
  id               uuid primary key default gen_random_uuid(),
  tenant_id        uuid not null references public.tenants(id),
  farm_id          uuid not null,
  code             text not null check (length(trim(code)) between 1 and 20),
  name             text,
  capacity         int not null check (capacity > 0 and capacity <= 10000),
  area_m2          numeric(10,2) check (area_m2 is null or area_m2 > 0),
  trough_length_m  numeric(8,2) check (trough_length_m is null or trough_length_m > 0),
  active           boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  created_by       uuid,
  updated_by       uuid,
  row_version      int not null default 1,
  sync_updated_at  timestamptz not null default now(),
  deleted_at       timestamptz,
  constraint pens_farm_fk foreign key (farm_id, tenant_id) references public.farms(id, tenant_id),
  constraint pens_id_farm_uk unique (id, farm_id)
);
create unique index pens_farm_code_uk on public.pens(farm_id, upper(code)) where deleted_at is null;
select public.apply_standard_triggers('public.pens', true, true);

-- Dietas (cadastro básico) — escopo empresa
create table public.diets (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references public.tenants(id),
  code              text not null,
  name              text not null,
  description       text,
  dry_matter_pct    numeric(5,2) check (dry_matter_pct is null or (dry_matter_pct > 0 and dry_matter_pct <= 100)),
  cost_per_kg       numeric(10,4) check (cost_per_kg is null or cost_per_kg >= 0),  -- R$/kg matéria natural
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid,
  updated_by        uuid,
  row_version       int not null default 1,
  sync_updated_at   timestamptz not null default now(),
  deleted_at        timestamptz,
  constraint diets_id_tenant_uk unique (id, tenant_id)
);
create unique index diets_code_uk on public.diets(tenant_id, upper(code)) where deleted_at is null;
select public.apply_standard_triggers('public.diets', false, true);

-- Lotes de confinamento (US-017)
create table public.feedlot_lots (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants(id),
  farm_id            uuid not null,
  pen_id             uuid not null,
  code               text not null check (length(trim(code)) between 1 and 30),
  start_date         date not null,
  expected_end_date  date,
  end_date           date,
  status             text not null default 'ativo' check (status in ('ativo', 'encerrado')),
  diet_id            uuid,           -- dieta atual/sugerida
  target_weight_kg   numeric(8,2) check (target_weight_kg is null or target_weight_kg > 0),
  notes              text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid,
  updated_by         uuid,
  row_version        int not null default 1,
  sync_updated_at    timestamptz not null default now(),
  deleted_at         timestamptz,
  constraint feedlot_lots_farm_fk foreign key (farm_id, tenant_id) references public.farms(id, tenant_id),
  constraint feedlot_lots_pen_fk foreign key (pen_id, farm_id) references public.pens(id, farm_id),
  constraint feedlot_lots_diet_fk foreign key (diet_id, tenant_id) references public.diets(id, tenant_id),
  constraint feedlot_lots_id_farm_uk unique (id, farm_id),
  constraint feedlot_lots_dates_chk check (expected_end_date is null or expected_end_date >= start_date),
  constraint feedlot_lots_end_chk check ((status = 'encerrado') = (end_date is not null) and (end_date is null or end_date >= start_date))
);
create unique index feedlot_lots_code_uk on public.feedlot_lots(farm_id, upper(code)) where deleted_at is null;
-- Premissa: um curral abriga no máximo um lote de confinamento ativo por vez
create unique index feedlot_lots_one_active_per_pen on public.feedlot_lots(pen_id) where status = 'ativo' and deleted_at is null;
select public.apply_standard_triggers('public.feedlot_lots', true, true);

-- Animais em confinamento (US-018)
create table public.feedlot_animals (
  id                uuid primary key default gen_random_uuid(),
  tenant_id         uuid not null references public.tenants(id),
  farm_id           uuid not null,
  feedlot_lot_id    uuid not null,
  animal_id         uuid not null,
  entry_date        date not null,
  entry_weight_kg   numeric(8,2) not null check (entry_weight_kg > 0 and entry_weight_kg <= 2000),
  exit_date         date,
  exit_weight_kg    numeric(8,2) check (exit_weight_kg is null or (exit_weight_kg > 0 and exit_weight_kg <= 2000)),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  created_by        uuid,
  updated_by        uuid,
  row_version       int not null default 1,
  sync_updated_at   timestamptz not null default now(),
  deleted_at        timestamptz,
  constraint feedlot_animals_lot_fk foreign key (feedlot_lot_id, farm_id) references public.feedlot_lots(id, farm_id),
  constraint feedlot_animals_animal_fk foreign key (animal_id, farm_id) references public.animals(id, farm_id),
  constraint feedlot_animals_exit_chk check (exit_date is null or exit_date >= entry_date)
);
-- Um animal só pode estar em um confinamento ativo
create unique index feedlot_animals_one_active on public.feedlot_animals(animal_id) where exit_date is null and deleted_at is null;
create index feedlot_animals_lot_idx on public.feedlot_animals(feedlot_lot_id) where deleted_at is null;
select public.apply_standard_triggers('public.feedlot_animals', true, true);

-- Controle de capacidade do curral (com bloqueio para evitar concorrência)
create or replace function public.tg_feedlot_animals_capacity()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_pen uuid; v_capacity int; v_count int; v_status text; v_start date;
begin
  if new.exit_date is not null or new.deleted_at is not null then return new; end if;
  if tg_op = 'UPDATE' and old.exit_date is null and old.deleted_at is null then return new; end if;

  select fl.pen_id, fl.status, fl.start_date into v_pen, v_status, v_start
    from public.feedlot_lots fl where fl.id = new.feedlot_lot_id;
  if v_status <> 'ativo' then
    raise exception 'O lote de confinamento está encerrado.' using errcode = '22023';
  end if;
  if new.entry_date < v_start then
    raise exception 'A data de entrada não pode ser anterior ao início do lote (%).', to_char(v_start, 'DD/MM/YYYY') using errcode = '22023';
  end if;
  select capacity into v_capacity from public.pens where id = v_pen for update;
  select count(*) into v_count
    from public.feedlot_animals fa join public.feedlot_lots fl on fl.id = fa.feedlot_lot_id
   where fl.pen_id = v_pen and fa.exit_date is null and fa.deleted_at is null and fa.id <> new.id;
  if v_count + 1 > v_capacity then
    raise exception 'Capacidade do curral excedida (capacidade: %, ocupação atual: %).', v_capacity, v_count using errcode = '23514';
  end if;
  return new;
end $$;
create trigger trg_feedlot_animals_capacity before insert or update on public.feedlot_animals
  for each row execute function public.tg_feedlot_animals_capacity();

-- Registros de trato (US-019)
create table public.feedings (
  id                 uuid primary key default gen_random_uuid(),
  tenant_id          uuid not null references public.tenants(id),
  farm_id            uuid not null,
  feedlot_lot_id     uuid not null,
  diet_id            uuid not null,
  feeding_date       date not null,
  meal_number        smallint not null default 1 check (meal_number between 1 and 12),  -- nº do trato no dia
  quantity_kg        numeric(10,2) not null check (quantity_kg > 0 and quantity_kg <= 200000),  -- kg matéria natural fornecida
  head_count         int not null check (head_count >= 0),   -- cabeças no lote na data (snapshot)
  leftover_kg        numeric(10,2) check (leftover_kg is null or leftover_kg >= 0),   -- sobra de cocho (opcional)
  notes              text,
  client_request_id  uuid,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  created_by         uuid,
  updated_by         uuid,
  row_version        int not null default 1,
  sync_updated_at    timestamptz not null default now(),
  deleted_at         timestamptz,
  constraint feedings_lot_fk foreign key (feedlot_lot_id, farm_id) references public.feedlot_lots(id, farm_id),
  constraint feedings_diet_fk foreign key (diet_id, tenant_id) references public.diets(id, tenant_id),
  constraint feedings_date_chk check (feeding_date <= current_date + 1),
  constraint feedings_leftover_chk check (leftover_kg is null or leftover_kg <= quantity_kg)
);
create unique index feedings_idem_uk on public.feedings(tenant_id, client_request_id) where client_request_id is not null;
create index feedings_lot_date_idx on public.feedings(feedlot_lot_id, feeding_date desc) where deleted_at is null;
select public.apply_standard_triggers('public.feedings', true, true);

-- Preenche head_count automaticamente e valida data dentro do período do lote
create or replace function public.tg_feedings_before()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_start date; v_end date;
begin
  select start_date, end_date into v_start, v_end from public.feedlot_lots where id = new.feedlot_lot_id;
  if new.feeding_date < v_start or (v_end is not null and new.feeding_date > v_end) then
    raise exception 'A data do trato deve estar dentro do período do lote de confinamento.' using errcode = '22023';
  end if;
  if tg_op = 'INSERT' and (new.head_count is null or new.head_count = 0) then
    select count(*) into new.head_count from public.feedlot_animals
     where feedlot_lot_id = new.feedlot_lot_id and deleted_at is null
       and entry_date <= new.feeding_date and (exit_date is null or exit_date > new.feeding_date);
  end if;
  if new.head_count = 0 then
    raise exception 'Não há animais no lote de confinamento na data informada.' using errcode = '22023';
  end if;
  return new;
end $$;
create trigger trg_feedings_before before insert or update on public.feedings
  for each row execute function public.tg_feedings_before();
